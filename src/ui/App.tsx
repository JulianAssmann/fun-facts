import { useEffect, useState, useSyncExternalStore } from "react";
import { currentLanguage, onLanguageChange } from "../i18n";
import type { RoomAccess } from "../net/access";
import type { Session } from "../session";
import { Actions, Latecomers } from "./Actions";
import { Board } from "./Board";
import { Card } from "./Card";
import { Crew } from "./Crew";
import { Header, StatusBar } from "./Header";
import { InviteDialog } from "./InviteDialog";
import { LookDialog } from "./LookDialog";
import { PasswordDialog } from "./PasswordDialog";
import { hint } from "./hint";
import { describe } from "./view";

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

  const enter = async (password: string) => {
    await access?.enterPassword(password);
    setLocked(false);
    connect?.();
  };

  return (
    <>
      <Header session={session} />
      {locked ? <PasswordDialog open onSubmit={enter} /> : <Room session={session} access={access} />}
    </>
  );
}

type DialogName = "invite" | "password" | "look";

function Room({ session, access }: { session: Session; access: RoomAccess | undefined }) {
  const [dialog, setDialog] = useState<DialogName | null>(access?.justProtected ? "invite" : null);
  const close = () => setDialog(null);
  const view = describe(session);
  const liningUp = view.phase === "place" || view.phase === "adjust" || view.phase === "reveal";

  return (
    <>
      <StatusBar session={session} access={access} onInvite={() => setDialog("invite")} />
      <main>
        <Card view={view} />
        <p id="say" aria-live="polite">
          {hint(view)}
        </p>
        <Latecomers view={view} />
        {liningUp && <Board view={view} />}
        <Actions view={view} />
      </main>
      {!liningUp && <Crew view={view} onEdit={() => setDialog("look")} />}
      <LookDialog session={session} open={dialog === "look"} onClose={close} />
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
