import { afterEach, expect, test, vi } from "vitest";
import { Coordinator } from "./coordinator";
import { decide } from "../game/commands";
import { newGame, sanitize } from "../game/state";
import type { Game } from "../game/state";
import type { Channel, Packet } from "./room";
const [a, b, c] = ["paaaaaa", "pbbbbbb", "pcccccc"] as const;
const people = [a, b, c].map((id) => ({ id, name: id, look: 0, answered: id !== c, passed: false, away: id === c }));
const ask: Game = { ...newGame(), admin: b, asker: a, players: [a, b, c], phase: "ask" };
const answer: Game = { ...ask, phase: "answer", question: "Mugs?" };
const missing = () => false;
afterEach(() => vi.useRealTimers());
test("early starts require an authorized actor and explicit confirmation of all missing seats", () => {
  const line = { kind: "line", exclude: [c] };
  expect(decide(answer, a, { kind: "line", exclude: [] }, people, missing)).toBeNull();
  expect(decide(answer, c, line, people, missing)).toBeNull();
  expect(decide(answer, b, line, people, missing)?.order).toEqual([a, b]);
  expect(
    decide(
      answer,
      b,
      { kind: "line", exclude: [] },
      people.map((p) => ({ ...p, passed: p.id === c })),
      missing,
    )?.order,
  ).toEqual([a, b]);
});
test("only the admin can assign a vacant seat after the grace period", () => {
  const cmd = { kind: "replace", target: "pdddddd", missing: c };
  const roster = people.map((p) => (p.id === c ? { ...p, id: cmd.target } : p));
  expect(decide(ask, a, cmd, roster, () => true)).toBeNull();
  expect(decide(ask, b, cmd, roster, missing)).toBeNull();
  expect(decide(ask, b, cmd, roster, () => true)?.players).toEqual([a, b, cmd.target]);
});
test("impossible rosters and turns fail snapshot validation", () => {
  expect(sanitize({ ...ask, banned: [a] })).toBeNull();
  expect(sanitize({ ...ask, phase: "place", order: [a, b], turn: 1, entries: { [a]: {}, [b]: {} } })).toBeNull();
});
test("a relay serializes concurrent moves, rejects stale commands and ignores old epochs", () => {
  vi.useFakeTimers();
  const packets: Packet[] = [];
  let deliver!: Parameters<Channel["onPacket"]>[0];
  const channel = {
    isHub: true,
    onPacket(handler: typeof deliver) {
      deliver = handler;
    },
    sendPacket(p: Packet) {
      packets.push(p);
    },
  };
  const client = {
    game: ask,
    me: b,
    people,
    gone: missing,
    accept(game: Game) {
      this.game = game;
    },
    status: vi.fn(),
  };
  const hub = new Coordinator(channel, client);
  hub.connection(true);
  vi.advanceTimersByTime(2500);
  const snapshot = packets[0];
  if (snapshot?.type !== "snapshot") throw Error("missing snapshot");
  const cmd = {
    type: "command",
    epoch: snapshot.epoch,
    id: "one",
    revision: 0,
    command: { kind: "ask", text: "Mugs?" },
  };
  deliver(cmd, a);
  deliver(cmd, a);
  deliver({ ...cmd, id: "two", command: { kind: "rounds", count: 7 } }, b);
  expect(client.game).toMatchObject({ version: 1, phase: "answer", question: "Mugs?", chosenRounds: 0 });
  expect(client.status).toHaveBeenLastCalledWith(true, true);
  hub.connection(false);
  hub.connection(true);
  const advanced = { ...client.game, version: 2 };
  deliver({ type: "recover", game: advanced }, a);
  vi.advanceTimersByTime(2500);
  deliver({ ...cmd, id: "three", revision: 2, command: { kind: "withdraw" } }, a);
  deliver({ type: "recover", game: ask }, a);
  expect(client.game).toEqual(advanced);
});
test("an empty display can relay the game but hands control to the first real player", () => {
  vi.useFakeTimers();
  const room = { isHub: true, onPacket: vi.fn(), sendPacket: vi.fn() };
  const client = {
    game: newGame(),
    me: c,
    people: people.slice(0, 0),
    gone: missing,
    accept(game: Game) {
      this.game = game;
    },
    status: vi.fn(),
  };
  const hub = new Coordinator(room, client);
  hub.connection(true);
  vi.advanceTimersByTime(2500);
  expect(client.game.admin).toBe("");
  client.people.push(people[1]!);
  hub.seatHost();
  expect(client.game).toMatchObject({ admin: b, asker: b, version: 1 });
  client.people.unshift(people[0]!);
  hub.seatHost();
  expect(client.game.admin).toBe(b);
  expect(room.sendPacket).toHaveBeenCalledTimes(2);
});
