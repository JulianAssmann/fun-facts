import { MAX_NAME } from "../game/state";
import { currentLanguage, languages, setLanguage, t } from "../i18n";
import { ResponsiveHeader } from "./ResponsiveHeader";
import type { RoomAccess } from "../net/access";
import type { View } from "./view";
import type { Session } from "../session";
import { InviteIcon, CrownIcon, PencilIcon } from "./icons";

export const Header = ({ session }: { session: Session }) => (
  <ResponsiveHeader compact={["place", "adjust", "reveal"].includes(session.game.phase)}>
    <h1>Fun Facts</h1>
    {session.canSetName && (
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
    )}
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
  </ResponsiveHeader>
);

interface StatusBarProps {
  view: View;
  /** Missing where the host decides who may join. */
  access: RoomAccess | undefined;
  onInvite: () => void;
  onManage: () => void;
}

/** Who is here. */
export function StatusBar({ view, access, onInvite, onManage }: StatusBarProps) {
  const { session, game, adminName } = view;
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
      <div className="roleStatus" role="status">
        {session.isAdmin && session.people.length > 1 ? (
          <button
            type="button"
            className="adminBadge"
            id="manage"
            onClick={onManage}
            title={t("manageTitle")}
            aria-label={t("admin") + " · " + t("manageTitle")}
            aria-haspopup="dialog"
          >
            <CrownIcon />
            {t("admin")}
            <svg viewBox="0 0 16 16" className="icon arrow" aria-hidden="true">
              <path d="m4 6 4 4 4-4" />
            </svg>
          </button>
        ) : game.admin ? (
          <span className="adminBadge">
            <CrownIcon />
            {t("admin")}
            {!session.isAdmin && " ·"}
            {!session.isAdmin && <bdi>{adminName}</bdi>}
          </span>
        ) : null}
      </div>
      {access && alone && maybeWrongPassword && (
        <button id="wrong" type="button" className="link" onClick={() => access.forgetPassword()}>
          {t("passwordOther")}
        </button>
      )}
    </div>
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
