import { useEffect, useState } from "react";
import { MAX_NAME } from "../game/state";
import { currentLanguage, languages, setLanguage, t } from "../i18n";
import type { RoomAccess } from "../net/access";
import type { Session } from "../session";
import { InviteIcon, PeopleIcon, PencilIcon } from "./icons";

export function Header({ session }: { session: Session }) {
  const [expanded, setExpanded] = useState(false);
  const compact = ["place", "adjust", "reveal"].includes(session.game.phase);
  return (
    <header className={compact ? "compact" : ""}>
      <h1>Fun Facts</h1>
      {compact && (
        <button className="chip" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {t("settings")}
        </button>
      )}
      {(!compact || expanded) && (
        <>
          <label htmlFor="nick">
            <span>{t("yourName")}</span>
            <input
              id="nick"
              maxLength={MAX_NAME}
              autoComplete="off"
              placeholder={session.defaultName || t("guest")}
              value={session.name}
              onChange={(event) => session.setName(event.target.value)}
            />
            <PencilIcon />
          </label>
          <select
            id="lang"
            aria-label={t("language")}
            value={currentLanguage()}
            onChange={(event) => setLanguage(event.target.value)}
          >
            {languages.map(({ code, name }) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </>
      )}
    </header>
  );
}

interface StatusBarProps {
  session: Session;
  /** Missing where the host decides who may join. */
  access: RoomAccess | undefined;
  onInvite: () => void;
  onManage: () => void;
}

/** Who is here. */
export function StatusBar({ session, access, onInvite, onManage }: StatusBarProps) {
  const alone = session.connection.online && session.people.length === 1;
  const maybeWrongPassword = Boolean(access?.isLocked && !access.isOwn);

  return (
    <div id="bar">
      <p id="live">{statusText(session, access, maybeWrongPassword)}</p>
      {access && session.game.phase === "lobby" && (
        <button id="invite" type="button" className="chip" title={t("inviteTitle")} onClick={onInvite}>
          <InviteIcon />
          <span>{t("inviteShort")}</span>
        </button>
      )}
      {session.isAdmin && session.people.length > 1 && (
        <button id="manage" type="button" className="chip" onClick={onManage}>
          <PeopleIcon />
          <span>{t("manage")}</span>
        </button>
      )}
      <AdminNotice session={session} />
      {access && alone && maybeWrongPassword && (
        <button id="wrong" type="button" className="link" onClick={() => access.forgetPassword()}>
          {t("passwordOther")}
        </button>
      )}
    </div>
  );
}

/** Tells someone who has just been put in charge. */
function AdminNotice({ session }: { session: Session }) {
  const { admin } = session.game;
  const [previous, setPrevious] = useState(admin);
  const [visible, setVisible] = useState(false);
  if (admin !== previous) {
    setPrevious(admin);
    setVisible(session.isAdmin && previous !== ""); // whoever opened the room knows
  }

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => setVisible(false), 8000);
    return () => clearTimeout(timer);
  }, [visible]);

  return (
    <p id="notice" role="status">
      {visible && t("nowAdmin")}
    </p>
  );
}

function statusText(session: Session, access: RoomAccess | undefined, maybeWrongPassword: boolean) {
  const { connection, players, isPlaying } = session;
  if (connection.error) return t(connection.error);
  if (!connection.online) return t(connection.attempts > 1 ? "stillTrying" : "connecting");
  if (!isPlaying) return t("waitOutside");
  if (players.length > 1) return t("playersHere", { n: players.length });
  if (!access) return t("aloneShare");
  return t(maybeWrongPassword ? "aloneLocked" : "aloneInvite");
}
