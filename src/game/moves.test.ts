import assert from "node:assert/strict";
import { test } from "vitest";
import * as moves from "./moves";
import { newGame, sanitize, turnOf } from "./state";
import type { Game } from "./state";

const ANA = "paaaaaaaa";
const BEN = "pbbbbbbbb";
const CEM = "pcccccccc";
const people = [ANA, BEN, CEM].map((id) => ({ id, name: id, look: 0 }));
const play = (game: Game, change: moves.Change) => {
  assert.ok(change, "the move is allowed");
  const next = moves.apply(game, change);
  assert.deepEqual(sanitize(next), next, "other pages accept the result");
  return next;
};
const lobby = (): Game => ({ ...newGame(), admin: ANA, asker: BEN });
const answering = () => {
  const game = play(lobby(), moves.startGame(lobby(), [ANA, BEN, CEM]));
  return play(game, moves.askQuestion(game, "How many mugs?"));
};
const liningUp = () => play(answering(), moves.startLineUp(answering(), people, 6));

test("a game needs two players and closes the room", () => {
  assert.equal(moves.startGame(lobby(), [ANA]), null);
  const game = play(lobby(), moves.startGame(lobby(), [ANA, BEN]));
  assert.deepEqual(game.players, [ANA, BEN]);
  assert.equal(moves.startGame(game, [ANA, BEN, CEM]), null);
});

test("the asker starts the line, the others follow in turn", () => {
  assert.deepEqual(liningUp().order, [BEN, CEM, ANA]);
});

test("a full round: everyone places, the first may move again, then it is scored", () => {
  let game = liningUp();
  game = play(game, moves.placeName(game, BEN, 0, 5));
  assert.equal(moves.placeName(game, ANA, 0, 9), null, "not Ana's turn");
  game = play(game, moves.placeName(game, CEM, 0, 9));
  game = play(game, moves.placeName(game, ANA, 1, 1));
  assert.equal(game.phase, "adjust");
  assert.equal(turnOf(game), BEN);
  assert.deepEqual(game.line, [CEM, ANA, BEN]);
  game = play(game, moves.placeName(game, BEN, 1, 5));
  assert.equal(game.phase, "reveal");
  assert.deepEqual(game.line, [CEM, BEN, ANA]);
  assert.deepEqual(game.history, [[3, 3]]);
});

test("skipping someone who left", () => {
  let game = liningUp();
  game = play(game, moves.placeName(game, BEN, 0, 5));
  game = play(game, moves.skipTurn(game));
  assert.equal(turnOf(game), ANA);
  assert.ok(!(CEM in game.entries));
  game = play(game, moves.placeName(game, ANA, 0, 7));
  game = play(game, moves.skipTurn(game)); // Ben's last move
  assert.deepEqual(game.history, [[2, 2]]);
});

test("a round with only one player left doesn't count", () => {
  let game = liningUp();
  game = play(game, moves.placeName(game, BEN, 0, 5));
  game = play(game, moves.skipTurn(game));
  game = play(game, moves.skipTurn(game));
  assert.equal(game.phase, "reveal");
  assert.deepEqual(game.history, [[0, 0]]);
});

test("the game ends after the last round and returns to the lobby", () => {
  const reveal: Game = { ...liningUp(), phase: "reveal", history: Array(6).fill([3, 3]) };
  const over = play(reveal, moves.afterReveal(reveal, CEM));
  assert.equal(over.phase, "over");
  const next = play(over, moves.backToLobby(over, CEM));
  assert.deepEqual([next.phase, next.players, next.history, next.admin], ["lobby", [], [], ANA]);
});

test("rounds can't go below what has been played", () => {
  const game: Game = {
    ...lobby(),
    phase: "ask",
    players: [ANA, BEN],
    history: [
      [1, 2],
      [2, 2],
    ],
  };
  assert.deepEqual(moves.setRounds(game, 1), { chosenRounds: 3, rounds: 3 });
  assert.equal(moves.setRounds({ ...game, phase: "place" }, 5), null);
});

test("latecomers get in once", () => {
  const game: Game = { ...lobby(), phase: "ask", players: [ANA, BEN] };
  assert.deepEqual(moves.letIn(game, CEM), { players: [ANA, BEN, CEM] });
  assert.equal(moves.letIn(game, BEN), null);
});

test("answers changed after placing count in the reveal", () => {
  let game = liningUp();
  game = play(game, moves.placeName(game, BEN, 0, 5));
  const changed = moves.withAnswers(
    game,
    new Map([
      [BEN, 20],
      [CEM, 1],
    ]),
  );
  assert.equal(changed.entries[BEN]?.answer, 20);
  assert.equal(changed.entries[CEM]?.answer, undefined, "not placed yet, so it stays secret");
  assert.equal(game.entries[BEN]?.answer, 5, "the original is untouched");
  assert.equal(changed.version, game.version, "nobody is interrupted");
});

test("a banned player leaves the line-up without holding it up", () => {
  let game = play(liningUp(), moves.placeName(liningUp(), BEN, 0, 5));
  const banned = play({ ...game, admin: ANA }, moves.ban({ ...game, admin: ANA }, CEM, ANA)); // on their turn
  assert.equal(turnOf(banned), ANA);
  assert.deepEqual([banned.players, banned.order, banned.banned], [[ANA, BEN], [BEN, ANA], [CEM]]);

  game = play({ ...game, admin: ANA }, moves.ban({ ...game, admin: ANA }, BEN, ANA)); // already placed
  assert.equal(turnOf(game), CEM, "the turn stays with the same player");
  assert.deepEqual(game.line, []);
});

test("banning the first player during their last move leads to the reveal", () => {
  let game: Game = { ...liningUp(), admin: ANA };
  game = play(game, moves.placeName(game, BEN, 0, 5));
  game = play(game, moves.placeName(game, CEM, 0, 9));
  game = play(game, moves.placeName(game, ANA, 1, 1));
  game = play(game, moves.ban(game, BEN, ANA));
  assert.equal(game.phase, "reveal");
  assert.deepEqual([game.line, game.history], [[CEM, ANA], [[2, 2]]]);
});

test("the admin role can be handed over, and the admin can't be banned", () => {
  const game = lobby();
  assert.equal(moves.ban(game, ANA, BEN), null);
  const next = play(game, moves.makeAdmin(game, BEN));
  assert.equal(next.admin, BEN);
  assert.ok(moves.ban(next, ANA, BEN), "a former admin is a normal player");
});

test("banning the asker passes the question on", () => {
  const game = play(lobby(), moves.startGame(lobby(), [ANA, BEN, CEM]));
  assert.equal(play(game, moves.ban(game, BEN, CEM)).asker, CEM);
});
