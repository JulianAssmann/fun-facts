import { modes, packs, ideaFor } from "./packs";
import type { Mode, Pack } from "./packs";
// The shared game state: one plain object that every player's page holds a copy of.
// Pages adopt the copy with the highest version, so no server or host is needed.

export const MAX_PLAYERS = 12;
export const MAX_ROUNDS = 24;
export const MAX_BANNED = 20;
/** Far more than a question needs. It only keeps the shared state small enough to send. */
export const MAX_QUESTION = 1000;
export const MAX_NAME = 16;

/** Identifies a player for as long as their tab stays open. */
export type PlayerId = string;

/**
 * lobby   everyone can join, the admin starts the game
 * ask     one player writes the question
 * answer  everyone answers in secret
 * place   players put their names in the line, one after the other
 * adjust  the first player may move once more
 * reveal  the answers are shown and scored
 * over    final score
 */
const PHASES = ["lobby", "ask", "answer", "place", "adjust", "reveal", "over"] as const;
export type Phase = (typeof PHASES)[number];

/** A name in the line-up. The answer is added when the name is placed. */
export interface Entry {
  name: string;
  look: number;
  answer?: number;
  estimate?: number;
}

/** Points scored, and how many names were in the line. */
export type RoundResult = [scored: number, size: number, expected?: number];

export interface Game {
  mode: Mode;
  pack: Pack;
  moderated: boolean;
  step: number;
  idea: number | null;
  used: number[];

  version: number;
  /** Tells apart games that began separately. */
  seed: number;
  phase: Phase;
  /** Opened the room. Starts games, sets the rounds, lets latecomers in. */
  admin: PlayerId | "";
  /** Those in the running game; empty in the lobby. */
  players: PlayerId[];
  seats: Record<string, string>;
  /** Removed by the admin; they can't come back into this room. */
  banned: PlayerId[];
  /** Writes the question and starts the line. Goes round in the order of the ids. */
  asker: PlayerId | "";
  question: string;
  questionNo: number;
  history: RoundResult[];
  /** Set by hand; 0 = automatic. */
  chosenRounds: number;
  /** Fixed once the first line-up starts; 0 until then. */
  rounds: number;
  /** Turn order of this round. */
  order: PlayerId[];
  /** Position in `order`. */
  turn: number;
  /** From most to least. */
  line: PlayerId[];
  entries: Record<PlayerId, Entry>;
}

export const newGame = (): Game => ({
  mode: "classic",
  pack: "mix",
  moderated: false,
  step: 0,
  idea: null,
  used: [],
  version: 0,
  seed: 1 + Math.floor(Math.random() * 1e9),
  phase: "lobby",
  admin: "",
  players: [],
  seats: {},
  banned: [],
  asker: "",
  question: "",
  questionNo: 0,
  history: [],
  chosenRounds: 0,
  rounds: 0,
  order: [],
  turn: 0,
  line: [],
  entries: {},
});

const isInt = (value: unknown, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;
export const isId = (value: unknown): value is PlayerId => typeof value === "string" && /^p[a-z0-9]{6,12}$/.test(value);
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
export const cleanText = (value: unknown, max: number): string =>
  typeof value === "string" ? value.replace(/\s+/g, " ").replace(/\p{C}/gu, "").trim().slice(0, max) : "";
export const cleanLook = (value: unknown): number => (isInt(value, 1e7) ? value : 0);

const isIdList = (value: unknown, max = MAX_PLAYERS): value is PlayerId[] =>
  Array.isArray(value) && value.length <= max && value.every(isId) && new Set(value).size === value.length;
const isPhase = (value: unknown): value is Phase => PHASES.includes(value as Phase);
const isResult = (value: unknown): value is RoundResult =>
  Array.isArray(value) && isInt(value[1], MAX_PLAYERS) && isInt(value[0], value[1]);

/** Other pages are not trusted: rebuild their state from checked parts, or return null. */
export function sanitize(raw: unknown): Game | null {
  if (!isRecord(raw)) return null;
  const { version, seed, phase, questionNo, chosenRounds, rounds, turn } = raw;
  const { admin, asker, players, banned, order, line, history } = raw;
  const mode = modes.find((m) => m === raw.mode) ?? "classic";
  const pack = packs.find((p) => p === raw.pack) ?? "mix";
  const used = Array.isArray(raw.used) ? raw.used.filter((v): v is number => !!ideaFor(v)).slice(-100) : [];
  if (!isPhase(phase)) return null;
  if (!isInt(version, 1e7) || !isInt(seed, 2e9) || !isInt(questionNo, 1e6)) return null;
  if (!isInt(chosenRounds, MAX_ROUNDS) || !isInt(rounds, MAX_ROUNDS) || !isInt(turn, MAX_PLAYERS)) return null;
  if (!isIdList(banned, MAX_BANNED)) return null;
  if (!isIdList(players) || !isIdList(order) || !isIdList(line)) return null;
  if (!Array.isArray(history) || history.length > MAX_ROUNDS || !history.every(isResult)) return null;
  if ((phase === "lobby") !== (players.length === 0)) return null;

  if (players.some((id) => banned.includes(id))) return null;
  if (isId(admin) && banned.includes(admin)) return null;
  if ((phase === "place" || phase === "adjust") && order.some((id) => !players.includes(id))) return null;
  if (phase === "place" && (turn !== line.length || order.slice(0, turn).some((id) => !line.includes(id)))) return null;
  if (phase === "adjust" && (turn !== 0 || line.length !== order.length)) return null;
  if (["ask", "answer", "lobby"].includes(phase) && (line.length || order.length || turn)) return null;
  if (phase === "lobby" && history.length) return null;
  if (rounds && history.length > rounds) return null;
  const seats: Record<string, string> = {};
  for (const id of players)
    if (isRecord(raw.seats) && typeof raw.seats[id] === "string") seats[id] = cleanText(raw.seats[id], MAX_NAME);
  const entries: Record<PlayerId, Entry> = {};
  for (const id of order) {
    const entry = isRecord(raw.entries) ? raw.entries[id] : null;
    if (!isRecord(entry)) return null;
    const { name, look, answer } = entry;
    entries[id] = { name: cleanText(name, MAX_NAME), look: cleanLook(look) };
    if (isInt(entry.estimate, 100)) entries[id].estimate = entry.estimate;
    if (typeof answer === "number" && Number.isFinite(answer)) entries[id].answer = answer;
  }
  if (!line.every((id) => entries[id]?.answer !== undefined)) return null;
  if ((phase === "place" || phase === "adjust") && !order[turn]) return null;
  const question = cleanText(raw.question, MAX_QUESTION);
  if (phase === "answer" && !question) return null;

  return {
    mode,
    pack,
    moderated: raw.moderated === true,
    step: isInt(raw.step, MAX_PLAYERS + 1) ? raw.step : 0,
    idea: ideaFor(raw.idea)?.id ?? null,
    used,
    version,
    seed,
    phase,
    admin: isId(admin) ? admin : "",
    players: [...players],
    seats,
    banned: [...banned],
    asker: isId(asker) ? asker : "",
    question,
    questionNo,
    history: history.map(([scored, size, expected]): RoundResult =>
      typeof expected === "number" && expected >= 0 && expected <= size ? [scored, size, expected] : [scored, size],
    ),
    chosenRounds,
    rounds,
    order: [...order],
    turn,
    line: [...line],
    entries,
  };
}

/** Above 0 if `a` is newer. Equal versions are settled by content, so that all pages pick the same one. */
export function compare(a: Game, b: Game): number {
  if (a.version !== b.version) return a.version - b.version;
  const x = JSON.stringify(a);
  const y = JSON.stringify(b);
  return x === y ? 0 : x > y ? 1 : -1;
}

/** Identifies the current question, to match secret answers to it. */
export const questionKey = (game: Game) => `${game.seed}.${game.questionNo}`;

/** The id of the player who may move a name right now, or null. */
export const turnOf = (game: Game): PlayerId | null =>
  game.mode !== "parallel" && (game.phase === "place" || game.phase === "adjust")
    ? (game.order[game.turn] ?? null)
    : null;

/** The line without the player who is moving. */
export const restOfLine = (game: Game) => game.line.filter((id) => id !== turnOf(game));

/** At least 6 rounds, and everyone goes first equally often. */
export const automaticRounds = (count: number) => (count < 2 ? 6 : count * Math.ceil(6 / count));

export const totalRounds = (game: Game, count: number) =>
  game.rounds || game.chosenRounds || automaticRounds(Math.min(MAX_PLAYERS, count));
