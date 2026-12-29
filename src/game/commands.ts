import { modes, packs, ideaFor, fits } from "./packs";
import type { Mode, Pack } from "./packs";
import * as moves from "./moves";
import { cleanText, MAX_QUESTION, isRecord, isId, MAX_ROUNDS, turnOf, totalRounds } from "./state";
import type { Game } from "./state";

export type Command =
  | { kind: "start" | "lobby" | "take" | "reopen" | "pass" | "withdraw" | "skip" | "next" }
  | { kind: "rounds"; count: number }
  | { kind: "line"; exclude: string[] }
  | { kind: "ask"; text: string; idea: number | null }
  | { kind: "options"; mode: Mode; pack: Pack; moderated: boolean }
  | { kind: "estimate"; value: number; answer: number; questionNo: number }
  | { kind: "finish" | "step" | "rematch" }
  | { kind: "admit" | "admin" | "ban"; target: string }
  | { kind: "place"; index: number; answer: number }
  | { kind: "replace"; target: string; missing: string };

export interface Member extends moves.Participant {
  away: boolean;
  answered: boolean;
  passed: boolean;
}
export function decide(
  game: Game,
  actor: string,
  command: unknown,
  people: Member[],
  gone: (id: string) => boolean,
): moves.Change {
  if (!isRecord(command) || !people.some((p) => p.id === actor) || game.banned.includes(actor)) return null;
  const { kind, target } = command;
  const players = people.filter((p) => !game.players.length || game.players.includes(p.id));
  const after = (id: string) => {
    const ids = players
      .filter((p) => !p.away && p.id !== id)
      .map((p) => p.id)
      .sort();
    return ids.find((other) => other > id) ?? ids[0] ?? id;
  };
  const seats = Object.fromEntries(people.map((p) => [p.id, p.name]));
  const admin = actor === game.admin;
  const asks = actor === game.asker;
  if (kind === "reopen" && !players.length && game.players.every(gone)) return moves.backToLobby(game, actor, actor);
  if (!players.some((p) => p.id === actor)) return null;
  switch (kind) {
    case "start": {
      const start =
        admin &&
        moves.startGame(game, [
          actor,
          ...players
            .map((p) => p.id)
            .filter((id) => id !== actor)
            .sort(),
        ]);
      return start ? { ...start, seats } : null;
    }
    case "rounds":
      return admin &&
        typeof command.count === "number" &&
        Number.isInteger(command.count) &&
        command.count >= 0 &&
        command.count <= MAX_ROUNDS
        ? moves.setRounds(game, command.count)
        : null;
    case "take":
      return gone(game.admin) ? { admin: actor } : null;
    case "admin":
      return admin && isId(target) && players.some((p) => p.id === target) ? moves.makeAdmin(game, target) : null;
    case "ban":
      return admin && isId(target) && people.some((p) => p.id === target)
        ? moves.ban(game, target, after(target))
        : null;
    case "admit": {
      const change = admin && isId(target) && people.some((p) => p.id === target) && moves.letIn(game, target);
      return change ? { ...change, seats: { ...game.seats, ...seats } } : null;
    }
    case "replace": {
      const old = command.missing;
      if (
        !admin ||
        !isId(target) ||
        !isId(old) ||
        !game.players.includes(old) ||
        !gone(old) ||
        people.some((p) => p.id === old) ||
        !people.some((p) => p.id === target) ||
        game.players.includes(target) ||
        !["ask", "answer", "reveal"].includes(game.phase)
      )
        return null;
      return {
        seats: { ...game.seats, ...seats },
        players: game.players.map((id) => (id === old ? target : id)),
        asker: game.asker === old ? target : game.asker,
      };
    }
    case "lobby":
      return (game.phase === "over" && admin) || game.players.filter((id) => !gone(id)).length < 2
        ? moves.backToLobby(game, after(game.asker))
        : null;
    case "options": {
      const pack = packs.find((p) => p === command.pack),
        mode = modes.find((m) => m === command.mode);
      return admin && game.phase === "lobby" && pack && mode && typeof command.moderated === "boolean"
        ? { pack, mode, moderated: command.moderated }
        : null;
    }
    case "rematch": {
      if (!admin || game.phase !== "over" || players.length < 2) return null;
      const lobby = { ...game, ...moves.backToLobby(game, after(game.asker)) };
      return {
        ...lobby,
        ...moves.startGame(
          lobby,
          players.map((p) => p.id),
        ),
        seats,
      };
    }
    case "ask": {
      const change = asks && moves.askQuestion(game, cleanText(command.text, MAX_QUESTION));
      if (!change) return null;
      const idea = ideaFor(command.idea)?.id ?? null;
      return { ...change, idea, used: idea === null ? game.used : [...game.used.filter((n) => n !== idea), idea] };
    }
    case "estimate": {
      const { answer, value } = command;
      if (
        command.questionNo !== game.questionNo ||
        typeof value !== "number" ||
        !Number.isInteger(value) ||
        value < 0 ||
        value > 100 ||
        typeof answer !== "number" ||
        !fits(game.idea, answer)
      )
        return null;
      return moves.estimate(game, actor, value, answer);
    }
    case "finish": {
      const missing = game.order.filter((id) => game.entries[id]?.estimate === undefined);
      return (admin || asks) && missing.length && missing.every(gone)
        ? moves.finishEstimates(game, game.entries, missing)
        : null;
    }
    case "step":
      return game.phase === "reveal" && game.moderated && (admin || asks) && game.step <= game.line.length
        ? { step: game.step + 1 }
        : null;
    case "pass":
      return asks || gone(game.asker) ? moves.passQuestionOn(game, after(game.asker)) : null;
    case "withdraw":
      return asks || gone(game.asker) ? moves.withdrawQuestion(game) : null;
    case "line": {
      const ready = players.filter((p) => p.answered);
      const missing = game.players.filter((id) => !players.some((p) => p.id === id && (p.answered || p.passed)));
      const excluded = command.exclude;
      if (!Array.isArray(excluded) || missing.some((id) => !excluded.includes(id))) return null;
      if (missing.length && !admin && !asks) return null;
      return moves.startLineUp(game, ready, totalRounds(game, game.players.length));
    }
    case "place": {
      const { answer, index } = command;
      return typeof answer === "number" &&
        Number.isFinite(answer) &&
        fits(game.idea, answer) &&
        typeof index === "number" &&
        Number.isInteger(index) &&
        index >= 0 &&
        index <= game.line.length
        ? moves.placeName(game, actor, index, answer)
        : null;
    }
    case "skip":
      return turnOf(game) && gone(turnOf(game)!) ? moves.skipTurn(game) : null;
    case "next":
      return game.moderated && (!(admin || asks) || (game.line.length && game.step <= game.line.length))
        ? null
        : moves.afterReveal(game, after(game.asker));
    default:
      return null;
  }
}
