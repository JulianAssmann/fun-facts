// Entry point for the version on claude.ai, where Claude connects the players and decides who may join.

import { onLanguageChange, t } from "../i18n";
import type { Presence, Room } from "../net/room";
import { Session } from "../session";
import { tabStorage } from "../storage";
import { SESSION_KEY, loadSettings, saveSettings, show } from "./shared";

/** The parts of Claude's page interface that the game uses. */
interface ClaudePeer {
  kind: "viewer" | "agent";
  sameTab: boolean;
  presence: Record<string, unknown>;
  updatedAt: number;
}
interface ClaudeRoom {
  presence(patch: object): Promise<void>;
  onPeers(handler: (change: { peers: ClaudePeer[] }) => void, onError: () => void): void;
  onConnection(handler: (online: boolean) => void, onError: () => void): void;
}
interface ClaudeUser {
  me(): Promise<{ name: string }>;
}
declare global {
  interface Window {
    claude?: {
      use?(name: "room"): Promise<ClaudeRoom | null>;
      use?(name: "user"): Promise<ClaudeUser | null>;
      /** Keeps the game across updates of the page. */
      hot?: { data?: unknown; ready?(start: (data: unknown) => void): void; snapshot?(read: () => unknown): void };
    };
  }
}

const adapt = (room: ClaudeRoom, failed: () => void): Room => ({
  setPresence: (presence: Presence) => void room.presence(presence).catch(() => {}),
  onPeers: (handler) =>
    room.onPeers(({ peers }) => {
      const viewers = peers.filter(({ kind }) => kind === "viewer");
      handler(viewers.map(({ sameTab, presence, updatedAt }) => ({ isThisPage: sameTab, presence, updatedAt })));
    }, failed),
  onConnection: (handler) => room.onConnection(handler, failed),
});

async function start(snapshot: unknown) {
  const save = (session: Session) => {
    tabStorage.set(SESSION_KEY, session.toJSON());
    saveSettings(session);
  };
  const session = new Session(save);
  loadSettings(session);
  session.restore(tabStorage.get(SESSION_KEY));
  session.restore(snapshot);
  session.defaultName = t("guest");
  onLanguageChange(() => save(session));
  window.claude?.hot?.snapshot?.(() => session.toJSON());
  show({ session });

  const failed = () => session.fail("noConnectionClaude");
  try {
    const [room, user] = await Promise.all([window.claude?.use?.("room"), window.claude?.use?.("user")]);
    const { name = "" } = (await user?.me()) ?? {};
    if (name) session.defaultName = name.split(" ")[0]!;
    if (room) session.connect(adapt(room, failed));
    else failed();
  } catch {
    failed();
  }
}

const hot = window.claude?.hot;
if (hot?.ready) hot.ready(start);
else void start(hot?.data);
