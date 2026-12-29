// One player's view of a game: who is here, the shared state, and what this player is doing.
// The interface reads from it and calls its methods; it knows nothing about how either looks.

import { deviceStorage } from "./storage";
import { randomLook } from "./creature/look";
import * as moves from "./game/moves";
import { pauseAfter, revealAt } from "./game/reveal";
import type { Reveal } from "./game/reveal";
import {
  MAX_NAME,
  MAX_QUESTION,
  cleanLook,
  cleanText,
  compare,
  isId,
  isRecord,
  newGame,
  questionKey,
  restOfLine,
  sanitize,
  totalRounds,
  turnOf,
} from "./game/state";
import type { Game, PlayerId } from "./game/state";
import type { TextKey } from "./i18n";
import type { Peer, Preview, Room } from "./net/room";

/** Someone with the page open. */
export interface Person {
  id: PlayerId;
  isMe: boolean;
  name: string;
  look: number;
  /** Their page is in the background. */
  away: boolean;
  answered: boolean;
  /** Their current answer, once their name is in the line. */
  placedAnswer: number | null;
  preview: Preview | null;
}

export interface Connection {
  online: boolean;
  attempts: number;
  /** Set if this page can't connect at all. */
  error: TextKey | null;
}

/** How long to wait for other players' state before deciding that this room is new. */
const SETTLE_MS = 2500;

/** Rooms that this device was banned from, by the seed of their game. */
const BANNED_KEY = "funfacts-banned";
const bannedSeeds = (): unknown[] => {
  const seeds = deviceStorage.get(BANNED_KEY);
  return Array.isArray(seeds) ? seeds : [];
};

const newId = (): PlayerId =>
  "p" +
  Math.floor(1e9 + Math.random() * 1e12)
    .toString(36)
    .padStart(8, "0");

export class Session {
  game = newGame();
  me = newId();
  name = "";
  defaultName = "";
  look = randomLook();
  /** This player's secret answer. It is only shared once their name is placed. */
  answer: { key: string; value: number } | null = null;
  /** Where this player is holding their name in the line, or null. */
  preview: number | null = null;
  drafts = { question: "", answer: "" };
  /** Questions already played or suggested, so that suggestions don't repeat. */
  seenQuestions = new Set<string>();
  connection: Connection = { online: false, attempts: 0, error: null };
  /** Goes up with every change, so that the interface knows when to draw. */
  revision = 0;

  #room: Room | null = null;
  #peers: Peer[] = [];
  #synced = false;
  #revealStep = 0;
  #revealTimer: ReturnType<typeof setTimeout> | undefined;
  #listeners = new Set<() => void>();
  #save: (session: Session) => void;

  /** `save` is called whenever something worth keeping has changed. */
  constructor(save: (session: Session) => void) {
    this.#save = save;
    document.addEventListener("visibilitychange", () => this.#share());
  }

  subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  #changed() {
    this.#share();
    this.#notify();
  }

  #notify() {
    this.revision++;
    this.#listeners.forEach((listener) => listener());
  }

  // ---------- people

  /** Everyone with the page open, this player first. */
  get people(): Person[] {
    const others = new Map<PlayerId, Person & { updatedAt: number }>();
    for (const { isThisPage, presence, updatedAt } of this.#peers) {
      const { id, name, look, away, answered, placedAnswer, preview } = presence;
      const hasAnswered = answered === questionKey(this.game);
      if (isThisPage || !isId(id) || id === this.me || this.game.banned.includes(id)) continue;
      const known = others.get(id); // a reloaded page can briefly show up twice
      if (known && known.updatedAt >= updatedAt) continue;
      others.set(id, {
        id,
        isMe: false,
        name: cleanText(name, MAX_NAME),
        look: cleanLook(look),
        away: Boolean(away),
        answered: this.game.phase === "answer" && hasAnswered,
        placedAnswer: hasAnswered && Number.isFinite(placedAnswer) ? Number(placedAnswer) : null,
        preview: isRecord(preview) ? { version: Number(preview.version), index: Number(preview.index) } : null,
        updatedAt,
      });
    }
    const self: Person = {
      id: this.me,
      isMe: true,
      name: this.displayName,
      look: this.look,
      away: false,
      answered: this.hasAnswered,
      placedAnswer: this.#placedAnswer,
      preview: null,
    };
    return [self, ...[...others.values()].sort((a, b) => (a.id < b.id ? -1 : 1))];
  }

  /** The players of the running game who are here; in the lobby that is everyone. */
  get players(): Person[] {
    const { players } = this.game;
    return players.length ? this.people.filter((p) => players.includes(p.id)) : this.people;
  }

  get displayName() {
    return cleanText(this.name, MAX_NAME) || cleanText(this.defaultName, MAX_NAME);
  }

  get isAdmin() {
    return this.game.admin === this.me;
  }

  /** Also true in a new tab on the same device, unless that player was let in before. */
  get isBanned() {
    const { banned, players, admin, seed } = this.game;
    if (banned.includes(this.me)) return true;
    return bannedSeeds().includes(seed) && !players.includes(this.me) && admin !== this.me;
  }

  /** False for someone who arrived after the start. */
  get isPlaying() {
    return !this.game.players.length || this.game.players.includes(this.me);
  }

  get isSynced() {
    return this.#synced;
  }

  get asker(): PlayerId {
    return this.game.asker || this.me;
  }

  get isMyTurn() {
    return turnOf(this.game) === this.me;
  }

  get hasAnswered() {
    return this.game.phase !== "ask" && this.answer?.key === questionKey(this.game);
  }

  get rounds() {
    return totalRounds(this.game, this.players.length);
  }

  /** What the reveal is showing right now, or null outside of it. */
  get reveal(): Reveal | null {
    return this.game.phase === "reveal" ? revealAt(this.game, this.#revealStep) : null;
  }

  /** Who comes after `id` when players take turns. */
  playerAfter(id: PlayerId): PlayerId {
    const ids = this.players
      .filter((p) => !p.away && p.id !== id)
      .map((p) => p.id)
      .sort();
    return ids.find((other) => other > id) ?? ids[0] ?? id;
  }

  // ---------- moves

  #play(change: moves.Change) {
    if (!change || this.isBanned) return;
    this.#adopt(moves.apply(this.game, change));
    this.#changed();
  }

  startGame() {
    if (this.isAdmin)
      this.#play(
        moves.startGame(
          this.game,
          this.people.map((p) => p.id),
        ),
      );
  }

  setRounds(count: number) {
    if (this.isAdmin) this.#play(moves.setRounds(this.game, count));
  }

  letIn(id: PlayerId) {
    if (this.isAdmin) this.#play(moves.letIn(this.game, id));
  }

  makeAdmin(id: PlayerId) {
    const isPlayer = this.players.some((p) => p.id === id); // not someone waiting outside
    if (this.isAdmin && isPlayer) this.#play(moves.makeAdmin(this.game, id));
  }

  ban(id: PlayerId) {
    if (this.isAdmin) this.#play(moves.ban(this.#upToDateGame, id, this.playerAfter(id)));
  }

  takeOverAsAdmin() {
    if (!this.people.some((p) => p.id === this.game.admin)) this.#play({ admin: this.me });
  }

  backToLobby() {
    this.#play(moves.backToLobby(this.game, this.playerAfter(this.asker)));
  }

  /** For someone waiting outside a game that everyone has left. */
  reopenLobby() {
    if (!this.players.length) this.#play(moves.backToLobby(this.game, this.me, this.me));
  }

  askQuestion(text: string) {
    if (this.asker !== this.me) return;
    const change = moves.askQuestion(this.game, cleanText(text, MAX_QUESTION));
    if (change) this.drafts.question = "";
    this.#play(change);
  }

  passQuestionOn() {
    this.#play(moves.passQuestionOn(this.game, this.playerAfter(this.asker)));
  }

  withdrawQuestion() {
    this.#play(moves.withdrawQuestion(this.game));
  }

  /** Answers can change until the reveal, but only those who answered in time take part in the line-up. */
  get canAnswer() {
    const { phase, entries } = this.game;
    return phase === "answer" || ((phase === "place" || phase === "adjust") && this.me in entries);
  }

  get #placedAnswer(): number | null {
    const isPlaced = this.game.entries[this.me]?.answer !== undefined;
    return isPlaced && this.answer && this.hasAnswered ? this.answer.value : null;
  }

  /** Everyone's latest answers count, not those from when they placed their name. */
  get #upToDateGame() {
    const answers = this.people.flatMap((p) => (p.placedAnswer === null ? [] : [[p.id, p.placedAnswer] as const]));
    return moves.withAnswers(this.game, new Map(answers));
  }

  giveAnswer(value: number) {
    if (!this.canAnswer) return;
    this.answer = { key: questionKey(this.game), value };
    this.#changed();
  }

  startLineUp() {
    if (this.hasAnswered)
      this.#play(
        moves.startLineUp(
          this.game,
          this.players.filter((p) => p.answered),
          this.rounds,
        ),
      );
  }

  /** Holds this player's name at a position, visible to everyone. */
  movePreview(index: number) {
    if (!this.isMyTurn || index === this.preview) return;
    this.preview = Math.max(0, Math.min(restOfLine(this.game).length, index));
    this.#changed();
  }

  placeName() {
    if (!this.isMyTurn || this.preview === null || !this.answer || !this.hasAnswered) return;
    this.#play(moves.placeName(this.#upToDateGame, this.me, this.preview, this.answer.value));
  }

  skipTurn() {
    if (!this.isMyTurn) this.#play(moves.skipTurn(this.#upToDateGame));
  }

  nextRound() {
    this.#play(moves.afterReveal(this.game, this.playerAfter(this.asker)));
  }

  setName(name: string) {
    if (!this.canSetName) return;
    this.name = name;
    this.#changed();
  }

  get canSetName() {
    return this.game.phase === "lobby";
  }

  setLook(look: number) {
    this.look = look;
    this.#changed();
  }

  // ---------- shared state

  #adopt(game: Game) {
    const before = this.game;
    this.game = game;
    if (this.isBanned) this.#leave();
    if (before.version !== game.version || before.seed !== game.seed) this.preview = this.#startingPosition();
    if (questionKey(before) !== questionKey(game)) this.drafts.answer = "";
    if (game.question) this.seenQuestions.add(game.question);
    const newReveal = game.phase === "reveal" && (before.phase !== "reveal" || before.questionNo !== game.questionNo);
    if (newReveal) this.#startReveal();
  }

  /** After a ban: remembers it on this device and disconnects. */
  #leave() {
    const others = bannedSeeds().filter((seed) => seed !== this.game.seed);
    deviceStorage.set(BANNED_KEY, [...others, this.game.seed].slice(-20));
    this.#room?.leave?.();
  }

  #startingPosition(): number | null {
    if (!this.isMyTurn) return null;
    if (this.game.phase === "adjust") return this.game.line.indexOf(this.me);
    return this.game.line.length ? null : 0;
  }

  #startReveal() {
    clearTimeout(this.#revealTimer);
    this.#revealStep = 0;
    const next = () => {
      const pause = pauseAfter(this.game, this.#revealStep);
      if (pause === null || this.game.phase !== "reveal") return;
      this.#revealTimer = setTimeout(() => {
        this.#revealStep++;
        this.#notify();
        next();
      }, pause);
    };
    next();
  }

  /** Tells the others about this player, and saves the session in this tab. */
  #share() {
    this.#save(this);
    this.#room?.setPresence({
      id: this.isBanned ? "" : this.me, // without an id, nobody lists them
      name: this.displayName,
      look: this.look,
      answered: this.hasAnswered ? questionKey(this.game) : null,
      placedAnswer: this.#placedAnswer,
      away: document.hidden ? 1 : null,
      preview: this.isMyTurn && this.preview !== null ? { version: this.game.version, index: this.preview } : null,
      game: this.#synced && !this.isBanned ? this.game : null,
    });
  }

  #hear(peers: Peer[]) {
    if (this.#synced && this.isBanned) return;
    this.#peers = peers;
    let newest: Game | null = null;
    for (const { isThisPage, presence } of peers) {
      const game = isThisPage ? null : sanitize(presence.game);
      if (game && (!newest || compare(game, newest) > 0)) newest = game;
    }
    // On joining, take over whatever the room is playing, even if this page remembers something else.
    if (newest && (!this.#synced || compare(newest, this.game) > 0)) {
      this.#synced = true;
      this.#adopt(newest);
      this.#share();
    }
    this.#notify();
  }

  // ---------- connection

  connect(room: Room) {
    this.#room = room;
    let settling = false;
    room.onTrouble?.((attempts) => this.#setConnection({ attempts }));
    room.onConnection((online) => {
      this.#setConnection(online ? { online, attempts: 0 } : { online });
      if (!online || this.#synced || settling) return;
      settling = true;
      setTimeout(() => this.#settle(), SETTLE_MS);
    });
    room.onPeers((peers) => this.#hear(peers));
    this.#share();
  }

  /** Nobody else shared a game, so this one counts, and whoever opened the room is the admin. */
  #settle() {
    if (this.#synced) return;
    this.#synced = true;
    if (!this.game.admin) this.game = { ...this.game, asker: this.me, admin: this.me };
    this.#changed();
  }

  fail(error: TextKey) {
    this.#room = null;
    this.#peers = [];
    this.#setConnection({ online: false, error });
  }

  #setConnection(change: Partial<Connection>) {
    this.connection = { ...this.connection, ...change };
    this.#notify();
  }

  // ---------- saving

  toJSON() {
    const { game, me, answer, drafts } = this;
    return { game, me, answer, drafts };
  }

  /** Continues a game after a reload. */
  restore(saved: unknown) {
    if (!isRecord(saved)) return;
    if (isId(saved.me)) this.me = saved.me;
    const { answer, drafts } = saved;
    if (isRecord(answer) && Number.isFinite(answer.value)) {
      this.answer = { key: String(answer.key), value: Number(answer.value) };
    }
    const game = sanitize(saved.game);
    if (game) this.#adopt(game);
    if (isRecord(drafts)) {
      this.drafts = { question: String(drafts.question ?? ""), answer: String(drafts.answer ?? "") };
    }
  }
}
