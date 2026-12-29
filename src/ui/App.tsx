import { useEffect, useState, useSyncExternalStore } from "react";
import { rating } from "../game/scoring";
import { currentLanguage, onLanguageChange } from "../i18n";
import type { RoomAccess } from "../net/access";
import type { Session } from "../session";
import { Welcome, Rules } from "./Welcome";
import { Actions, Latecomers } from "./Actions";
import { PlayBoard, Recap } from "./Play";
import { Card } from "./Card";
import { Confetti } from "./Confetti";
import { Crew } from "./Crew";
import { Header, StatusBar } from "./Header";
import { InviteDialog } from "./InviteDialog";
import { LookDialog } from "./LookDialog";
import { ManageDialog } from "./ManageDialog";
import { Removed } from "./Removed";
import { PasswordDialog } from "./PasswordDialog";
import { t } from "../i18n";
import { Screen } from "./Screen";
import { Feedback, ReactBar, useFeedback } from "./Feedback";
import { Readiness } from "./Readiness";
import { hint } from "./hint";
import { describe } from "./view";
import type { View } from "./view";

interface Props {
  session: Session;
  /** Invite link and password. Missing where the host decides who may join. */
  access?: RoomAccess;
  /** Joins the room, once the password is known. */
  connect?: () => void;
}

export function App({ session, access, connect }: Props) {
  useSyncExternalStore(session.subscribe, () => session.revision);
  const language = useSyncExternalStore(onLanguageChange, currentLanguage);
  const [locked, setLocked] = useState(access !== undefined && access.roomId === null);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  if (session.spectator && access && !locked && !session.isBanned)
    return <Screen access={access} view={describe(session)} />;
  const enter = async (password: string) => {
    await access?.enterPassword(password);
    setLocked(false);
    connect?.();
  };

  return (
    <>
      <Header session={session} />
      {access && !access.code ? (
        <Welcome session={session} access={access} />
      ) : session.isBanned ? (
        <Removed access={access} />
      ) : locked ? (
        <PasswordDialog open onSubmit={enter} />
      ) : (
        <Room session={session} access={access} />
      )}
    </>
  );
}

const isPerfectRound = ({ reveal, results }: View) => {
  const { scored = 0, size = 0 } = results.at(-1) ?? {};
  return reveal?.stage === "done" && size > 1 && scored === size;
};
const isGreat = ({ game }: View) => ["ratingFlawless", "ratingGreat"].includes(rating(game.history).key);

type DialogName = "invite" | "password" | "look" | "manage";

function Room({ session, access }: { session: Session; access: RoomAccess | undefined }) {
  const [dialog, setDialog] = useState<DialogName | null>(access?.justProtected ? "invite" : null);
  const close = () => setDialog(null);
  const view = describe(session);
  const feedback = useFeedback(view);
  const celebrating = isPerfectRound(view) || (view.phase === "over" && isGreat(view));
  const liningUp = view.phase === "place" || view.phase === "adjust" || view.phase === "reveal";

  return (
    <>
      <StatusBar
        session={session}
        access={access}
        onInvite={() => setDialog("invite")}
        onManage={() => setDialog("manage")}
      />
      {session.status !== "connected" && session.game.admin && (
        <div className="recovery" role="status">
          <section>
            <h2 className="big">
              {t(session.connection.error ?? (session.connection.online ? "syncing" : "resuming"))}
            </h2>
            <p>{t("reconnectHint")}</p>
          </section>
        </div>
      )}
      <main inert={!session.isSynced}>
        <Card view={view} />
        {view.phase === "lobby" && <Rules session={session} firstVisit />}
        <p id="say" aria-live="polite">
          {hint(view)}
        </p>
        {session.rejected && <div role="alert">{t("rejected")}</div>}
        {view.phase === "answer" && <Readiness key={session.game.questionNo} view={view} />}
        {view.phase === "lobby" && <Feedback access={access} feedback={feedback} />}
        <Latecomers view={view} />
        {liningUp && <PlayBoard key={session.game.questionNo} view={view} />}
        {view.phase === "reveal" && feedback.emojis && <ReactBar view={view} />}
        {view.phase === "over" && <Recap view={view} />}
        <Actions view={view} />
      </main>
      {celebrating && <Confetti />}
      {!liningUp && <Crew view={view} onEdit={() => setDialog("look")} />}
      <LookDialog session={session} open={dialog === "look"} onClose={close} />
      <ManageDialog session={session} open={dialog === "manage" && session.isAdmin} onClose={close} />
      {access && (
        <>
          <InviteDialog
            session={session}
            access={access}
            open={dialog === "invite"}
            onClose={close}
            onProtect={() => setDialog("password")}
          />
          <PasswordDialog
            open={dialog === "password"}
            onCancel={close}
            onSubmit={(password) => access.protect(password)}
          />
        </>
      )}
    </>
  );
}
