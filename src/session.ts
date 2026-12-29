import { fits } from "./game/packs";
import { cleanPicks } from "./game/recap";
import type { Memory, Picks, Predictions } from "./game/recap";
// One player's view of a game: who is here, the shared state, and what this player is doing.
// The interface reads from it and calls its methods; it knows nothing about how either looks.

import { deviceStorage } from "./storage";
import { randomLook } from "./creature/look";
import { Coordinator } from "./net/coordinator";
import { decide } from "./game/commands";
import type { Command } from "./game/commands";
import * as moves from "./game/moves";
import { pauseAfter, revealAt } from "./game/reveal";
import type { Reveal } from "./game/reveal";
import {
  MAX_NAME,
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
  passed: boolean;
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

export const reactions = ["😮", "😂", "👏", "💛"] as const;
export class Session {
  spectator = false;
  #reaction: { key: string; icon: string; target: string } | null = null;
  react(icon: string) {
    const target = [...(this.reveal?.shown ?? [])].at(-1);
    if (!target || this.spectator || this.#reaction || !this.isPlaying || !reactions.some((r) => r === icon)) return;
    this.#reaction = { key: questionKey(this.game), icon, target };
    this.#changed();
    setTimeout(() => {
      this.#reaction = null;
      this.#changed();
    }, 2100);
  }
  get reacting() {
    return !!this.#reaction;
  }
  get cheers() {
    const shown = this.reveal?.shown;
    if (!shown?.size) return [];
    const peers = this.#peers.filter((p) => !p.isThisPage).map((p) => p.presence);
    return [...peers, { id: this.me, reaction: this.#reaction }].flatMap(({ id, reaction }) => {
      if (
        !isId(id) ||
        !this.game.players.includes(id) ||
        !isRecord(reaction) ||
        reaction.key !== questionKey(this.game) ||
        !isId(reaction.target) ||
        !shown.has(reaction.target)
      )
        return [];
      const icon = reactions.find((r) => r === reaction.icon);
      return icon ? [{ id, icon, target: reaction.target }] : [];
    });
  }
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
  connection: Connection = { online: false, attempts: 0, error: null };
  /** Goes up with every change, so that the interface knows when to draw. */
  revision = 0;

  #room: Room | null = null;
  #peers: Peer[] = [];
  #synced = false;
  #coordinator?: Coordinator;
  picks: Picks = {};
  memories: Memory[] = [];
  predict(id: string, index: number) {
    if (this.game.mode !== "predict" || this.game.phase !== "place" || this.isMyTurn || id !== turnOf(this.game))
      return;
    this.picks[id] = index;
    this.#save(this);
    this.#notify();
  }
  #archive() {
    const game = this.game;
    if (game.phase !== "reveal") return;
    const predictions: Predictions = { [this.me]: { ...this.picks } };
    for (const { presence } of this.#peers) {
      if (isId(presence.id) && presence.id !== this.me && presence.answered === questionKey(game))
        predictions[presence.id] = cleanPicks(presence.picks);
    }
    const last = this.memories.at(-1);
    if (last && questionKey(last.game) === questionKey(game)) {
      for (const [id, picks] of Object.entries(predictions))
        if (Object.keys(picks).length) last.predictions[id] = picks;
    } else this.memories.push({ game, predictions });
  }
  #passed = "";
  #absence = new Map<string, number>();
  #cursorTimer?: ReturnType<typeof setTimeout>;
  #lastPresence = "";
  rejected = false;
  get passed() {
    return this.#passed === questionKey(this.game);
  }
  get status() {
    if (this.connection.error) return "disconnected";
    if (!this.connection.online) return this.game.admin ? "reconnecting" : "connecting";
    return this.#synced ? "connected" : "synchronizing";
  }
  gone = (id: string) => this.status === "connected" && Date.now() - (this.#absence.get(id) ?? Infinity) >= 12000;
  #trackAbsence() {
    if (this.status !== "connected") return;
    const here = new Set(this.people.filter((p) => !p.away).map((p) => p.id));
    for (const id of [this.game.admin, ...this.game.players]) {
      if (here.has(id)) this.#absence.delete(id);
      else if (id && !this.#absence.has(id)) {
        this.#absence.set(id, Date.now());
        setTimeout(() => this.#notify(), 12010);
      }
    }
  }
  #revealStep = 0;
  #revealTimer: ReturnType<typeof setTimeout> | undefined;
  #listeners = new Set<() => void>();
  #save: (session: Session) => void;

  /** `save` is called whenever something worth keeping has changed. */
  constructor(save: (session: Session) => void) {
    this.#save = save;
    document.addEventListener("visibilitychange", () => {
      this.#trackAbsence();
      this.#changed();
    });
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
      const { id, name, look, away, answered, passed, preview } = presence;
      const hasAnswered = answered === questionKey(this.game);
      if (presence.spectator === true || isThisPage || !isId(id) || id === this.me || this.game.banned.includes(id))
        continue;
      const known = others.get(id); // a reloaded page can briefly show up twice
      if (known && known.updatedAt >= updatedAt) continue;
      others.set(id, {
        id,
        isMe: false,
        name: cleanText(name, MAX_NAME),
        look: cleanLook(look),
        away: Boolean(away),
        answered: this.game.phase === "answer" && hasAnswered,
        passed: passed === questionKey(this.game),
        preview: isRecord(preview) ? { version: Number(preview.version), index: Number(preview.index) } : null,
        updatedAt,
      });
    }
    const self: Person = {
      id: this.me,
      isMe: true,
      name: this.displayName,
      look: this.look,
      away: document.hidden,
      answered: this.hasAnswered,
      passed: this.passed,
      preview: null,
    };
    return [...(this.spectator ? [] : [self]), ...[...others.values()].sort((a, b) => (a.id < b.id ? -1 : 1))];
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
    return !this.spectator && (!this.game.players.length || this.game.players.includes(this.me));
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
    const { moderated, step, line } = this.game;
    const index = moderated ? (step > line.length ? 100 : step) : this.#revealStep;
    return this.game.phase === "reveal" ? revealAt(this.game, index) : null;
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

  #play(command: Command) {
    if (this.spectator || this.status !== "connected" || this.isBanned) return;
    this.rejected = false;
    if (this.#coordinator) {
      this.#coordinator.submit(command);
      return;
    }
    const change = decide(this.game, this.me, command, this.people, this.gone);
    if (change) this.accept(moves.apply(this.game, change));
  }
  accept = (game: Game) => {
    this.#adopt(game);
    this.#trackAbsence();
    this.#changed();
  };
  startGame() {
    this.#play({ kind: "start" });
  }
  setRounds(count: number) {
    this.#play({ kind: "rounds", count });
  }
  letIn(target: string) {
    this.#play({ kind: "admit", target });
  }
  replace(target: string, missing: string) {
    this.#play({ kind: "replace", target, missing });
  }
  makeAdmin(target: string) {
    this.#play({ kind: "admin", target });
  }
  ban(target: string) {
    this.#play({ kind: "ban", target });
  }
  takeOverAsAdmin() {
    this.#play({ kind: "take" });
  }
  backToLobby() {
    this.#play({ kind: "lobby" });
  }
  reopenLobby() {
    this.#play({ kind: "reopen" });
  }
  configure(options: Pick<Game, "mode" | "pack" | "moderated">) {
    this.#play({ kind: "options", mode: options.mode, pack: options.pack, moderated: options.moderated });
  }
  estimate(value: number) {
    if (this.answer && this.hasAnswered)
      this.#play({ kind: "estimate", value, answer: this.answer.value, questionNo: this.game.questionNo });
  }
  finish() {
    this.#play({ kind: "finish" });
  }
  revealNext() {
    this.#play({ kind: "step" });
  }
  rematch() {
    this.#play({ kind: "rematch" });
  }
  askQuestion(text: string, idea: number | null = null) {
    this.#play({ kind: "ask", text, idea });
  }
  passQuestionOn() {
    this.#play({ kind: "pass" });
  }
  withdrawQuestion() {
    this.#play({ kind: "withdraw" });
  }
  get canAnswer() {
    return this.isPlaying && this.game.phase === "answer" && !this.passed;
  }
  giveAnswer(value: number) {
    if (!this.canAnswer || !fits(this.game.idea, value) || this.status !== "connected") return;
    this.answer = { key: questionKey(this.game), value };
    this.#changed();
  }
  sitOut() {
    if (!this.isPlaying || this.game.phase !== "answer" || this.status !== "connected") return;
    this.#passed = this.passed ? "" : questionKey(this.game);
    this.answer = null;
    this.#changed();
  }
  startLineUp(exclude: string[] = []) {
    this.#play({ kind: "line", exclude });
  }
  movePreview(index: number) {
    if (!this.isMyTurn || index === this.preview || this.status !== "connected") return;
    this.preview = Math.max(0, Math.min(restOfLine(this.game).length, index));
    this.#notify();
    if (this.#cursorTimer) return;
    this.#cursorTimer = setTimeout(() => {
      this.#cursorTimer = undefined;
      if (!this.isMyTurn || this.preview === null) return;
      if (this.#room?.channel)
        this.#room.channel.sendPacket({ type: "cursor", preview: { version: this.game.version, index: this.preview } });
      else this.#share();
    }, 50);
  }
  placeName() {
    if (this.isMyTurn && this.preview !== null && this.answer && this.hasAnswered)
      this.#play({ kind: "place", index: this.preview, answer: this.answer.value });
  }
  skipTurn() {
    this.#play({ kind: "skip" });
  }
  nextRound() {
    this.#play({ kind: "next" });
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
    if (game.phase === "lobby" || game.seed !== before.seed || !game.history.length) this.memories = [];
    this.game = game;
    if (questionKey(before) !== questionKey(game)) this.picks = {};
    this.#archive();
    if (game.phase === "answer" && game.asker === this.me) this.drafts.question = "";
    if (questionKey(before) !== questionKey(game)) {
      this.answer = null;
      this.#passed = "";
    }
    if (this.isBanned) this.#leave();
    if (before.version !== game.version || before.seed !== game.seed) this.preview = this.#startingPosition();
    if (questionKey(before) !== questionKey(game)) this.drafts.answer = "";
    const newReveal = game.phase === "reveal" && (before.phase !== "reveal" || before.questionNo !== game.questionNo);
    if (newReveal && !game.moderated) this.#startReveal();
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
    const presence = {
      id: this.isBanned ? "" : this.me, // without an id, nobody lists them
      spectator: this.spectator,
      reaction: this.#reaction,
      name: this.spectator ? "" : this.displayName,
      look: this.look,
      answered: this.hasAnswered ? questionKey(this.game) : null,
      picks: this.game.phase === "reveal" ? this.picks : null,
      passed: this.passed ? questionKey(this.game) : null,
      away: document.hidden ? (1 as const) : null,
      preview: this.isMyTurn && this.preview !== null ? { version: this.game.version, index: this.preview } : null,
      game: !this.#coordinator && this.#synced && !this.isBanned ? this.game : null,
    };
    const key = JSON.stringify(presence);
    if (this.#room && key !== this.#lastPresence) {
      this.#lastPresence = key;
      this.#room.setPresence(presence);
    }
  }

  #hear(peers: Peer[]) {
    if (this.#synced && this.isBanned) return;
    if (this.#coordinator && !this.connection.online) return;
    this.#peers = peers;
    this.#archive();
    this.#trackAbsence();
    if (this.#coordinator) {
      this.#coordinator.seatHost();
      this.#notify();
      return;
    }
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
    if (room.channel) {
      const session = this;
      this.#coordinator = new Coordinator(room.channel, {
        get game() {
          return session.game;
        },
        get me() {
          return session.me;
        },
        get people() {
          return session.people;
        },
        gone: this.gone,
        accept: this.accept,
        status: (ready, rejected = false) => {
          this.#synced = ready;
          this.rejected = rejected;
          this.#trackAbsence();
          this.#notify();
        },
      });
    }
    let settling = false;
    room.onTrouble?.((attempts) => this.#setConnection({ attempts }));
    room.onConnection((online) => {
      if (this.#coordinator && online === this.connection.online) return;
      if (!online) {
        this.#synced = false;
        this.#absence.clear();
      }
      this.#setConnection(online ? { online, attempts: 0 } : { online });
      if (this.#coordinator) {
        this.#coordinator.connection(online);
        return;
      }
      if (!online || this.#synced || settling) return;
      settling = true;
      setTimeout(() => {
        settling = false;
        if (this.connection.online) this.#settle();
      }, SETTLE_MS);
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
    return { game, me, answer, drafts, passed: this.#passed, memories: this.memories, picks: this.picks };
  }

  /** Continues a game after a reload. */
  restore(saved: unknown) {
    if (!isRecord(saved)) return;
    if (isId(saved.me)) this.me = saved.me;
    const game = sanitize(saved.game);
    if (game) this.#adopt(game);
    this.picks = cleanPicks(saved.picks);
    if (game && Array.isArray(saved.memories))
      this.memories = saved.memories.slice(-24).flatMap((m) => {
        if (!isRecord(m)) return [];
        const item = sanitize(m.game);
        if (!item || item.seed !== game.seed || item.phase !== "reveal") return [];
        const predictions: Predictions = {};
        if (isRecord(m.predictions))
          for (const [id, picks] of Object.entries(m.predictions)) if (isId(id)) predictions[id] = cleanPicks(picks);
        return [{ game: item, predictions }];
      });
    if (typeof saved.passed === "string") this.#passed = saved.passed;
    const { answer, drafts } = saved;
    if (isRecord(answer) && Number.isFinite(answer.value)) {
      this.answer = { key: String(answer.key), value: Number(answer.value) };
    }
    if (isRecord(drafts)) {
      this.drafts = { question: String(drafts.question ?? ""), answer: String(drafts.answer ?? "") };
    }
  }
}
