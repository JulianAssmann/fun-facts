import type { Game, PlayerId } from "../game/state";

/** Where a player holds their name before placing it. Counts only for that version of the game. */
export interface Preview {
  version: number;
  index: number;
}

/** What each player shares with everyone. */
export interface Presence {
  id: PlayerId;
  spectator: boolean;
  reaction: { key: string; icon: string; target: string } | null;
  picks: Record<string, number> | null;
  name: string;
  look: number;
  /** The key of the question they have answered, never the answer itself. */
  answered: string | null;
  passed: string | null;
  away: 1 | null;
  preview: Preview | null;
  game: Game | null;
}

/** An open page in the room. Its presence comes from outside, so it has to be checked. */
export interface Peer {
  isThisPage: boolean;
  presence: Record<string, unknown>;
  updatedAt: number;
}

/** How a host connects the players. */
export interface Room {
  channel?: Channel;
  setPresence(presence: Presence): void;
  onPeers(handler: (peers: Peer[]) => void): void;
  onConnection(handler: (online: boolean) => void): void;
  /** Called with the number of failed attempts in a row. */
  onTrouble?(handler: (attempts: number) => void): void;
  /** Disconnects for good. */
  leave?(): void;
}

/** The website has a single relay. Other hosts can supply only the presence API. */
export interface Channel {
  readonly isHub: boolean;
  sendPacket(packet: Packet): void;
  onPacket(handler: (packet: Record<string, unknown>, sender: string | null) => void): void;
}
export type Packet =
  | { type: "recover"; game: Game }
  | { type: "snapshot"; game: Game; epoch: string }
  | { type: "command"; epoch: string; revision: number; id: string; command: unknown }
  | { type: "ack"; id: string; accepted: boolean }
  | { type: "cursor"; preview: Preview | null };
