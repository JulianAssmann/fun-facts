// Connects the players' browsers directly to each other with WebRTC, through PeerJS.
//
// One browser is the hub: it holds a fixed id that follows from the room, and relays messages to the rest.
// If the hub leaves, the others race to claim that id. The game carries on, since every page has the full state.
//
// Messages: {id, presence}  someone's current presence
//           {id, gone}      someone left (sent by the hub)
//           {ping}          still here
//           {bye}           the sender is closing

import { Peer } from "peerjs";
import type { DataConnection } from "peerjs";
import { signalling } from "../config";
import { isRecord } from "../game/state";
import type { Packet, Peer as RoomPeer, Presence, Room } from "./room";

const PING_MS = 3000;
const SILENCE_MS = 14000;
const JOIN_TIMEOUT_MS = 12000;
const MAX_PEOPLE = 40;
const MAX_PRESENCE = 8000; // characters

const isPhone = () => matchMedia("(pointer:coarse)").matches;
const soon = (ms: number) => Math.random() * ms; // spreads out simultaneous attempts

export const canConnect = () => "RTCPeerConnection" in globalThis;

type Person = Pick<RoomPeer, "presence" | "updatedAt">;
type Message =
  | { packet: Packet; source?: string }
  | { id: string; presence: Record<string, unknown> }
  | { id: string; gone: 1 }
  | { ping: 1 }
  | { bye: 1 };

export class PeerRoom implements Room {
  #hubId: string;
  readonly channel = this;
  #receive?: (packet: Record<string, unknown>, sender: string | null) => void;
  get isHub() {
    return this.#isHub;
  }
  onPacket(handler: (packet: Record<string, unknown>, sender: string | null) => void) {
    this.#receive = handler;
  }
  #snapshot: Packet | null = null;
  sendPacket(packet: Packet) {
    if (packet.type === "cursor") this.#presence.preview = packet.preview;
    if (!this.#isHub) {
      send(this.#hub, { packet });
      return;
    }
    if (packet.type === "snapshot") this.#snapshot = packet;
    this.#relay({ packet, source: this.#self });
  }
  #cursor(source: string, packet: Record<string, unknown>) {
    const who = this.#people.get(source);
    if (!who || source === this.#self) return;
    who.presence.preview = packet.preview;
    this.#notifyPeers();
  }
  #self = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
  #people = new Map<string, Person>();
  #presence: Record<string, unknown> = {};
  #peersHandlers: ((peers: RoomPeer[]) => void)[] = [];
  #connectionHandlers: ((online: boolean) => void)[] = [];
  #troubleHandlers: ((attempts: number) => void)[] = [];

  #peer: Peer | null = null;
  #isHub = false;
  /** As hub: the connections to the others. */
  #links = new Map<DataConnection, { id: string | null; heardAt: number }>();
  /** Otherwise: the connection to the hub. */
  #hub: DataConnection | null = null;
  #hubHeardAt = 0;

  #attempt = 0; // callbacks from earlier attempts are ignored
  #failures = 0;
  #left = false;
  #online = false;
  #notifying = false;

  constructor(roomId: string) {
    this.#hubId = "funfacts-lineup-" + roomId;
    this.#people.set(this.#self, { presence: this.#presence, updatedAt: Date.now() });
    setInterval(() => this.#keepAlive(), PING_MS);
    addEventListener("pagehide", () => this.#sayBye());
    addEventListener("pageshow", (event) => {
      if (event.persisted) this.#restart(0);
    });
    document.addEventListener("visibilitychange", () => this.#handOver());
    this.#claimHub();
  }

  // ---------- used by the session

  setPresence(presence: Presence) {
    this.#presence = { ...presence };
    this.#people.set(this.#self, { presence: this.#presence, updatedAt: Date.now() });
    const message = { id: this.#self, presence: this.#presence };
    if (this.#isHub) this.#relay(message);
    else send(this.#hub, message);
    this.#notifyPeers();
  }

  onPeers(handler: (peers: RoomPeer[]) => void) {
    this.#peersHandlers.push(handler);
    this.#notifyPeers();
  }

  onConnection(handler: (online: boolean) => void) {
    this.#connectionHandlers.push(handler);
    setTimeout(() => handler(this.#online));
  }

  onTrouble(handler: (attempts: number) => void) {
    this.#troubleHandlers.push(handler);
  }

  leave() {
    // A moment for the messages that are still on their way.
    setTimeout(() => {
      this.#sayBye();
      this.#left = true;
      this.#restart(0);
    }, 300);
  }

  #notifyPeers() {
    if (this.#notifying) return;
    this.#notifying = true;
    setTimeout(() => {
      this.#notifying = false;
      const peers = [...this.#people].map(([id, { presence, updatedAt }]) => ({
        isThisPage: id === this.#self,
        presence,
        updatedAt,
      }));
      this.#peersHandlers.forEach((handler) => handler(peers));
    }, 15);
  }

  #setOnline(online: boolean) {
    if (online) this.#failures = 0;
    if (online === this.#online) return;
    this.#online = online;
    this.#connectionHandlers.forEach((handler) => handler(online));
  }

  #failed() {
    this.#failures++;
    this.#troubleHandlers.forEach((handler) => handler(this.#failures));
  }

  #learn(id: string, presence: Record<string, unknown>) {
    if (id === this.#self || (!this.#people.has(id) && this.#people.size >= MAX_PEOPLE)) return;
    this.#people.set(id, { presence, updatedAt: Date.now() });
    this.#notifyPeers();
  }

  #forget(id: string) {
    if (id !== this.#self && this.#people.delete(id)) this.#notifyPeers();
  }

  // ---------- finding the room

  /** Drops everything and finds the room again. */
  #restart(delay: number) {
    const attempt = ++this.#attempt;
    const old = this.#peer;
    this.#peer = this.#hub = null;
    this.#isHub = false;
    this.#snapshot = null;
    this.#links.clear();
    for (const id of [...this.#people.keys()]) if (id !== this.#self) this.#people.delete(id);
    this.#setOnline(false);
    this.#notifyPeers();
    destroy(old);
    setTimeout(() => {
      if (attempt === this.#attempt && !this.#left) this.#claimHub();
    }, delay);
  }

  #claimHub() {
    const attempt = this.#attempt;
    const current = () => attempt === this.#attempt;
    const peer = (this.#peer = new Peer(this.#hubId, { ...signalling }));

    peer.on("open", () => {
      if (!current()) return;
      this.#isHub = true;
      this.#setOnline(true);
      this.#notifyPeers();
    });
    peer.on("connection", (link) => {
      link.on("open", () => {
        if (!current()) return;
        this.#links.set(link, { id: null, heardAt: Date.now() });
        for (const [id, { presence }] of this.#people) send(link, { id, presence });
        if (this.#snapshot) send(link, { packet: this.#snapshot });
      });
      link.on("data", (message) => current() && this.#heardFromPlayer(link, message));
      link.on("close", () => current() && this.#dropLink(link));
      link.on("error", () => current() && this.#dropLink(link));
    });
    peer.on("disconnected", () => {
      // Only the signalling server is lost: the players stay connected, but nobody new could join.
      if (!current() || !this.#isHub) return;
      setTimeout(() => {
        if (!current() || !peer.disconnected || peer.destroyed) return;
        try {
          peer.reconnect();
        } catch {
          this.#restart(1000);
        }
      }, 1000);
    });
    peer.on("error", (error) => {
      if (!current()) return;
      if (error.type === "unavailable-id") {
        if (this.#isHub) return this.#restart(300);
        destroy(peer);
        return this.#joinHub();
      }
      if (this.#isHub) return; // trouble with a single player
      this.#failed();
      this.#restart(3000);
    });
  }

  #joinHub() {
    const attempt = this.#attempt;
    const current = () => attempt === this.#attempt;
    const peer = (this.#peer = new Peer({ ...signalling }));
    const giveUp = () => {
      clearTimeout(timeout);
      if (!current() || this.#online) return;
      this.#failed();
      this.#restart(500 + soon(1200));
    };
    const timeout = setTimeout(giveUp, JOIN_TIMEOUT_MS);

    peer.on("open", () => {
      if (!current()) return;
      const link = peer.connect(this.#hubId, { reliable: true, serialization: "json" });
      link.on("open", () => {
        if (!current()) return;
        clearTimeout(timeout);
        this.#hub = link;
        this.#hubHeardAt = Date.now();
        send(link, { id: this.#self, presence: this.#presence });
        this.#setOnline(true);
      });
      link.on("data", (message) => current() && this.#heardFromHub(message));
      link.on("close", () => current() && this.#hub && this.#restart(soon(800)));
    });
    peer.on("error", giveUp);
  }

  // ---------- messages

  #relay(message: Message, except?: DataConnection) {
    for (const link of this.#links.keys()) if (link !== except) send(link, message);
  }

  #heardFromPlayer(link: DataConnection, message: unknown) {
    const info = this.#links.get(link);
    if (!info) return;
    info.heardAt = Date.now();
    if (!isRecord(message)) return;
    if (message.bye) return this.#dropLink(link);
    if (isRecord(message.packet) && info.id) {
      const sender = this.#people.get(info.id)?.presence.id;
      if (typeof sender !== "string") return;
      if (message.packet.type === "cursor") {
        if (JSON.stringify(message.packet).length > 160) return;
        this.#cursor(info.id, message.packet);
        this.#relay({ packet: message.packet as Packet, source: info.id }, link);
      } else if (message.packet.type === "command" || message.packet.type === "recover")
        this.#receive?.(message.packet, sender);
      return;
    }
    if (!isPresence(message) || message.id === this.#self) return;
    if (!info.id && [...this.#links.values()].some((other) => other.id === message.id)) return;
    if (info.id && this.#people.get(info.id)?.presence.id !== message.presence.id) return;
    if ([...this.#people].some(([key, p]) => key !== message.id && p.presence.id === message.presence.id)) {
      // A previous connection may briefly outlive a page reload. Retry after it closes.
      this.#dropLink(link);
      return;
    }
    if (info.id && info.id !== message.id) return; // speaks only for themselves
    info.id = message.id;
    this.#learn(message.id, message.presence);
    this.#relay({ id: message.id, presence: message.presence }, link);
  }

  #heardFromHub(message: unknown) {
    this.#hubHeardAt = Date.now();
    if (!isRecord(message)) return;
    if (message.bye) this.#restart(180 + soon(500));
    else if (message.gone) this.#forget(String(message.id));
    else if (isRecord(message.packet)) {
      if (message.packet.type === "cursor" && typeof message.source === "string")
        this.#cursor(message.source, message.packet);
      else this.#receive?.(message.packet, null);
    } else if (isPresence(message)) this.#learn(message.id, message.presence);
  }

  #dropLink(link: DataConnection) {
    const info = this.#links.get(link);
    if (!info) return;
    this.#links.delete(link);
    try {
      link.close();
    } catch {
      // Already closed.
    }
    const stillHere = [...this.#links.values()].some((other) => other.id === info.id);
    if (!info.id || stillHere) return;
    this.#forget(info.id);
    this.#relay({ id: info.id, gone: 1 });
  }

  #keepAlive() {
    const now = Date.now();
    if (this.#isHub) {
      this.#relay({ ping: 1 });
      for (const [link, { heardAt }] of this.#links) if (now - heardAt > SILENCE_MS) this.#dropLink(link);
    } else if (this.#hub) {
      send(this.#hub, { ping: 1 });
      if (now - this.#hubHeardAt > SILENCE_MS) this.#restart(soon(800));
    }
  }

  #sayBye() {
    if (this.#isHub) this.#relay({ bye: 1 });
    else send(this.#hub, { bye: 1 });
  }

  /** Phones freeze pages in the background, so a phone that is the hub makes way at once. */
  #handOver() {
    if (!document.hidden || !this.#isHub || !this.#links.size || !isPhone()) return;
    this.#relay({ bye: 1 });
    setTimeout(() => this.#restart(2500), 60);
  }
}

function send(link: DataConnection | null, message: Message) {
  try {
    if (link?.open) link.send(message);
  } catch {
    // A broken connection reports itself through its close event.
  }
}

function destroy(peer: Peer | null) {
  try {
    peer?.destroy();
  } catch {
    // Nothing left to clean up.
  }
}

const isPresence = (message: Record<string, unknown>): message is { id: string; presence: Record<string, unknown> } =>
  typeof message.id === "string" &&
  message.id.length < 40 &&
  isRecord(message.presence) &&
  JSON.stringify(message.presence).length < MAX_PRESENCE;
