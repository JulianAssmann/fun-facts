// Entry point for the website, where players connect through PeerJS.

import { onLanguageChange, t } from "../i18n";
import { RoomAccess } from "../net/access";
import { PeerRoom, canConnect } from "../net/peer-room";
import { Session } from "../session";
import { recordFrom, tabStorage } from "../storage";
import { SESSION_KEY, loadSettings, saveSettings, show } from "./shared";

const access = new RoomAccess();

const screen = new URLSearchParams(location.search).has("screen") && !!access.code;
const storageKey = screen ? SESSION_KEY + "-screen" : SESSION_KEY;
let lastSnapshot = "";
const save = (session: Session) => {
  const data = { ...session.toJSON(), room: access.code };
  const key = JSON.stringify(data);
  if (key !== lastSnapshot) {
    tabStorage.set(storageKey, data);
    lastSnapshot = key;
  }
  if (!screen) saveSettings(session);
};
const session = new Session(save);
session.spectator = screen;
loadSettings(session);

const saved = recordFrom(tabStorage.get(storageKey));
session.restore(saved.room === access.code ? saved : { me: saved.me });
// Tells apart guests who haven't entered a name.
session.defaultName = `${t("guest")} ${10 + (parseInt(session.me.slice(-4), 36) % 90)}`;
onLanguageChange(() => save(session));

const connect = () => {
  if (access.roomId === null || session.isBanned) return;
  if (canConnect()) session.connect(new PeerRoom(access.roomId));
  else session.fail("noConnection");
};
connect();
show({ session, access, connect });
