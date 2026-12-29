import { apply } from "../game/moves";
import { decide } from "../game/commands";
import type { Command, Member } from "../game/commands";
import { isRecord, compare, sanitize } from "../game/state";
import type { Game } from "../game/state";
import type { Channel } from "./room";

interface Client {
  game: Game;
  me: string;
  people: Member[];
  gone: (id: string) => boolean;
  accept: (game: Game) => void;
  status: (ready: boolean, rejected?: boolean) => void;
}
const token = () => crypto.randomUUID();

/** Only the current relay decides moves. Recovery is deliberately bounded so late tabs cannot overwrite live play. */
export class Coordinator {
  #channel: Channel;
  #client: Client;
  #epoch = "";
  #seen = new Set<string>();
  #pending = "";
  #timer?: ReturnType<typeof setTimeout>;
  #timeout?: ReturnType<typeof setTimeout>;
  #candidate?: Game;
  constructor(channel: Channel, client: Client) {
    this.#client = client;
    this.#channel = channel;
    channel.onPacket((packet, sender) => this.#packet(packet, sender));
  }
  connection(online: boolean) {
    clearTimeout(this.#timer);
    clearTimeout(this.#timeout);
    this.#epoch = "";
    this.#pending = "";
    this.#seen.clear();
    this.#client.status(false);
    if (!online) return;
    const client = this.#client;
    if (!this.#channel.isHub) {
      if (client.game.admin) this.#channel.sendPacket({ type: "recover", game: client.game });
      return;
    }
    this.#candidate = client.game.admin ? client.game : undefined;
    this.#timer = setTimeout(() => {
      this.#epoch = token();
      // A shared screen may start the relay before anyone has taken a seat.
      const host = client.people[0]?.id ?? "";
      client.accept(this.#candidate ?? { ...client.game, admin: host, asker: host });
      client.status(true);
      this.#publish();
    }, 2500);
  }
  seatHost() {
    const client = this.#client;
    if (!this.#channel.isHub || !this.#epoch || client.game.admin || client.game.phase !== "lobby") return;
    const host = client.people[0]?.id;
    if (!host) return;
    client.accept(apply(client.game, { admin: host, asker: host }));
    this.#publish();
  }
  #publish() {
    this.#channel.sendPacket({ type: "snapshot", epoch: this.#epoch, game: this.#client.game });
  }
  submit(command: Command) {
    if (!this.#epoch || this.#pending) return;
    const id = token();
    const packet = { type: "command" as const, id, epoch: this.#epoch, revision: this.#client.game.version, command };
    if (this.#channel.isHub) {
      this.#packet(packet, this.#client.me);
      return;
    }
    this.#pending = id;
    this.#channel.sendPacket(packet);
    this.#timeout = setTimeout(() => {
      if (this.#pending === id) {
        this.#pending = "";
        this.#client.status(true, true);
      }
    }, 5000);
  }
  #packet(packet: Record<string, unknown>, sender: string | null) {
    const { type, id, epoch, revision, command } = packet;
    const client = this.#client;
    if (!this.#channel.isHub) {
      if (sender !== null) return;
      if (type === "ack" && id === this.#pending) {
        clearTimeout(this.#timeout);
        this.#pending = "";
        client.status(true, !packet.accepted);
      }
      if (type !== "snapshot" || typeof epoch !== "string" || !epoch) return;
      const game = sanitize(packet.game);
      if (!game || (epoch === this.#epoch && game.version <= client.game.version)) return;
      this.#epoch = epoch;
      client.accept(game);
      client.status(true);
      return;
    }
    if (type === "recover" && !this.#epoch) {
      const candidate = sanitize(packet.game);
      if (candidate?.admin && (!this.#candidate || compare(candidate, this.#candidate) > 0))
        this.#candidate = candidate;
      return;
    }
    if (
      type !== "command" ||
      !sender ||
      typeof id !== "string" ||
      id.length > 64 ||
      !this.#epoch ||
      epoch !== this.#epoch ||
      this.#seen.has(id)
    )
      return;
    this.#seen.add(id);
    if (this.#seen.size > 512) this.#seen.delete(this.#seen.values().next().value!);
    const game = client.game;
    // Different players can submit their estimate concurrently. Each seat can vote once for this question.
    const current =
      revision === game.version ||
      (isRecord(command) && command.kind === "estimate" && command.questionNo === game.questionNo);
    const change = current ? decide(game, sender, command, client.people, client.gone) : null;
    const next = change && sanitize(apply(game, change));
    if (next) {
      client.accept(next);
      this.#publish();
    }
    if (sender === client.me) client.status(true, !next);
    else this.#channel.sendPacket({ type: "ack", id, accepted: !!next });
  }
}
