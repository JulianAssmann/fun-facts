import { useState } from "react";
import { Creature } from "../creature/Creature";
import { t } from "../i18n";
import type { RoomAccess } from "../net/access";
import type { Session } from "../session";
import { deviceStorage } from "../storage";
import { Dialog } from "./Dialog";
import { LookDialog } from "./LookDialog";
import { Practice } from "./Practice";
import "./welcome.css";

export function Welcome({ access, session }: { access: RoomAccess; session: Session }) {
  const [edit, setEdit] = useState(false);
  const [bad, setBad] = useState(false);
  return (
    <main className="welcome">
      <section id="card">
        <button className="cast" onClick={() => setEdit(true)} aria-label={t("lookHint")}>
          <Creature look={4356} />
          <Creature look={session.look} />
          <Creature look={8708} />
        </button>
        <h2 className="big">{t("tagline")}</h2>
        <button className="big createRoom" onClick={() => access.openNewRoom()}>
          {t("createRoom")}
        </button>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setBad(!access.join(String(new FormData(e.currentTarget).get("code"))));
          }}
        >
          <input
            name="code"
            placeholder={t("roomCode")}
            aria-label={t("roomCode")}
            autoComplete="off"
            autoCapitalize="characters"
            onChange={() => setBad(false)}
          />
          <button>{t("joinRoom")}</button>
        </form>
        {bad && <p role="alert">{t("codeInvalid")}</p>}
        <Rules session={session} />
      </section>
      <LookDialog session={session} open={edit} onClose={() => setEdit(false)} />
    </main>
  );
}

export function Rules({ session, firstVisit = false }: { session: Session; firstVisit?: boolean }) {
  const [open, setOpen] = useState(() => firstVisit && !deviceStorage.get("funfacts-intro"));
  const close = () => {
    deviceStorage.set("funfacts-intro", true);
    setOpen(false);
  };
  return (
    <>
      <button className="link" onClick={() => setOpen(true)}>
        {t("rules")}
      </button>
      <Dialog id="tutorial" open={open} onClose={close}>
        <Practice look={session.look} close={close} />
      </Dialog>
    </>
  );
}
