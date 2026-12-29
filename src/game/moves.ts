// The rules. Each move takes the game and returns only what changes.
// Moves are pure functions: they know nothing about the network or the page.

import { MAX_BANNED, MAX_PLAYERS, MAX_ROUNDS, restOfLine, turnOf } from "./state";
import type { Entry, Game, PlayerId, RoundResult } from "./state";
import { chance, inOrder } from "./scoring";

/** What a move changes, or null if it isn't allowed. */
export type Change = Partial<Game> | null;
type Entries = Record<PlayerId, Entry>;
export type Participant = { id: PlayerId; name: string; look: number };

/** The game after a move. */
export const apply = (game: Game, change: Partial<Game>): Game => ({ ...game, ...change, version: game.version + 1 });

const emptyRound = {
  step: 0,
  idea: null,
  question: "",
  order: [],
  turn: 0,
  line: [],
  entries: {},
} satisfies Partial<Game>;

// ---------- lobby

export function startGame(game: Game, ids: PlayerId[]): Change {
  if (game.phase !== "lobby" || ids.length < 2) return null;
  const players = ids.slice(0, MAX_PLAYERS);
  const asker = players.includes(game.asker) ? game.asker : [...players].sort()[0]!;
  return { ...emptyRound, phase: "ask", players, asker };
}

export const backToLobby = (game: Game, nextAsker: PlayerId, admin = game.admin): Partial<Game> => ({
  ...emptyRound,
  phase: "lobby",
  admin,
  players: [],
  seats: {},
  asker: nextAsker,
  questionNo: game.questionNo + 1,
  history: [],
  rounds: 0,
});

/** `count` 0 means automatic. */
export function setRounds(game: Game, count: number): Change {
  if (game.phase !== "lobby" && game.phase !== "ask") return null;
  const chosenRounds = count ? Math.max(game.history.length + 1, Math.min(MAX_ROUNDS, count)) : 0;
  return { chosenRounds, rounds: game.history.length ? chosenRounds : 0 };
}

export const makeAdmin = (game: Game, id: PlayerId): Change =>
  id === game.admin || game.banned.includes(id) ? null : { admin: id };

export function letIn(game: Game, id: PlayerId): Change {
  if (game.phase === "lobby" || game.players.includes(id) || game.players.length >= MAX_PLAYERS) return null;
  return { players: [...game.players, id] };
}

// ---------- question

export const askQuestion = (game: Game, question: string): Change =>
  game.phase === "ask" && question ? { phase: "answer", question } : null;

export const passQuestionOn = (game: Game, nextAsker: PlayerId): Change =>
  game.phase === "ask" ? { asker: nextAsker } : null;

export const withdrawQuestion = (game: Game): Change =>
  game.phase === "answer" ? { phase: "ask", question: "", questionNo: game.questionNo + 1 } : null;

// ---------- line-up

/** `participants` are those who have answered. The asker goes first. */
export function startLineUp(game: Game, participants: Participant[], rounds: number): Change {
  if (game.phase !== "answer" || participants.length < 2) return null;
  const chosen = participants.slice(0, MAX_PLAYERS);
  const ids = chosen.map((p) => p.id).sort();
  const first = Math.max(
    0,
    ids.findIndex((id) => id >= game.asker),
  );
  return {
    phase: "place",
    rounds,
    order: [...ids.slice(first), ...ids.slice(0, first)],
    turn: 0,
    line: [],
    entries: Object.fromEntries(chosen.map(({ id, name, look }) => [id, { name, look }])),
  };
}

function reveal(game: Game, line: PlayerId[], entries: Entries): Partial<Game> {
  const result: RoundResult = line.length > 1 ? [inOrder(line, entries).size, line.length] : [0, 0];
  const expected = chance(line.map((id) => entries[id]!.answer!));
  if (expected !== undefined) result.push(expected);
  return { phase: "reveal", step: 0, line, entries, turn: 0, history: [...game.history, result] };
}

/** After the last player, the first one gets a final move. */
const afterLastTurn = (game: Game, order: PlayerId[], line: PlayerId[], entries: Entries): Partial<Game> =>
  order.length > 1 ? { phase: "adjust", order, turn: 0, line, entries } : { ...reveal(game, line, entries), order };

export function placeName(game: Game, id: PlayerId, index: number, answer: number): Change {
  const entry = game.entries[id];
  if (turnOf(game) !== id || !entry) return null;
  const line = restOfLine(game);
  line.splice(index, 0, id);
  const entries = { ...game.entries, [id]: { ...entry, answer } };
  if (game.phase === "adjust") return reveal(game, line, entries);
  if (game.turn + 1 < game.order.length) return { line, entries, turn: game.turn + 1 };
  return afterLastTurn(game, game.order, line, entries);
}

/** The player whose turn it is has gone. */
export function skipTurn(game: Game): Change {
  const id = turnOf(game);
  if (!id) return null;
  if (game.phase === "adjust") return reveal(game, game.line, game.entries);
  const order = game.order.filter((other) => other !== id);
  const { [id]: _gone, ...entries } = game.entries;
  if (game.turn < order.length) return { order, entries };
  return afterLastTurn(game, order, game.line, entries);
}

/** Removes someone for good. Names that have already been scored stay in the result. */
export function ban(game: Game, id: PlayerId, nextAsker: PlayerId): Change {
  if (id === game.admin || game.banned.includes(id)) return null;
  const change: Partial<Game> = {
    players: game.players.filter((other) => other !== id),
    seats: Object.fromEntries(Object.entries(game.seats).filter(([pid]) => pid !== id)),
    banned: [...game.banned, id].slice(-MAX_BANNED),
  };
  if (game.phase === "ask" && game.asker === id) change.asker = nextAsker;
  return { ...change, ...withoutPlayer(game, id) };
}

/** Takes someone out of a line-up that is still going on. */
function withoutPlayer(game: Game, id: PlayerId): Partial<Game> {
  if (game.mode === "parallel" && game.phase === "place") return finishEstimates(game, game.entries, [id]) ?? {};
  const position = game.order.indexOf(id);
  if ((game.phase !== "place" && game.phase !== "adjust") || position < 0) return {};
  const order = game.order.filter((other) => other !== id);
  const line = game.line.filter((other) => other !== id);
  const { [id]: _gone, ...entries } = game.entries;
  if (game.phase === "adjust") {
    return position === 0 ? { ...reveal(game, line, entries), order } : { order, line, entries };
  }
  const turn = position < game.turn ? game.turn - 1 : game.turn;
  return turn < order.length ? { order, line, entries, turn } : afterLastTurn(game, order, line, entries);
}

export function afterReveal(game: Game, nextAsker: PlayerId): Change {
  if (game.phase !== "reveal") return null;
  if (game.history.length >= game.rounds) return { phase: "over" };
  return { ...emptyRound, phase: "ask", asker: nextAsker, questionNo: game.questionNo + 1 };
}

export function estimate(game: Game, actor: string, value: number, answer: number): Change {
  const entry = game.entries[actor];
  if (game.mode !== "parallel" || game.phase !== "place" || !entry || entry.estimate !== undefined) return null;
  return finishEstimates(game, { ...game.entries, [actor]: { ...entry, estimate: value, answer } }, []);
}

export function finishEstimates(game: Game, input: Entries, exclude: string[]): Change {
  if (game.mode !== "parallel" || game.phase !== "place") return null;
  const order = game.order.filter((id) => !exclude.includes(id));
  const entries = Object.fromEntries(order.map((id) => [id, input[id]!]));
  if (order.some((id) => entries[id]?.estimate === undefined)) return { order, entries };
  const line = [...order].sort((a, b) => entries[b]!.estimate! - entries[a]!.estimate!);
  return { ...reveal(game, line, entries), order };
}
