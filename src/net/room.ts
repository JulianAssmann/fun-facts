import type { Game, PlayerId } from "../game/state";

/** Where a player holds their name before placing it. Counts only for that version of the game. */
export interface Preview {
  version: number;
  index: number;
}

/** What each player shares with everyone. */
export interface Presence {
  id: PlayerId;
  name: string;
  look: number;
  /** The key of the question they have answered, never the answer itself. */
  answered: string | null;
  /**
   * The answer of someone whose name is in the line. It can still change until the reveal. It isn't part of the
   * game, because changing the game would interrupt whoever is moving a name.
   */
  placedAnswer: number | null;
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
  setPresence(presence: Presence): void;
  onPeers(handler: (peers: Peer[]) => void): void;
  onConnection(handler: (online: boolean) => void): void;
  /** Called with the number of failed attempts in a row. */
  onTrouble?(handler: (attempts: number) => void): void;
  /** Disconnects for good. */
  leave?(): void;
}
