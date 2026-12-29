// Entry point for the website, where players connect through PeerJS.

import { onLanguageChange, t } from "../i18n";
import { RoomAccess } from "../net/access";
import { PeerRoom, canConnect } from "../net/peer-room";
import { Session } from "../session";
import { recordFrom, tabStorage } from "../storage";
import { SESSION_KEY, loadSettings, saveSettings, show } from "./shared";

const access = new RoomAccess();

let lastSnapshot = "";
const save = (session: Session) => {
  const data = { ...session.toJSON(), room: access.code };
  const key = JSON.stringify(data);
  if (key !== lastSnapshot) {
    tabStorage.set(SESSION_KEY, data);
    lastSnapshot = key;
  }
  saveSettings(session);
};
const session = new Session(save);
loadSettings(session);

const saved = recordFrom(tabStorage.get(SESSION_KEY));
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
