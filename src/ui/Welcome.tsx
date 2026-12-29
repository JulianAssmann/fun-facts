import { useState } from "react";
import { Creature } from "../creature/Creature";
import { t } from "../i18n";
import type { RoomAccess } from "../net/access";
import type { Session } from "../session";
import { deviceStorage } from "../storage";
import { Dialog } from "./Dialog";
import { LookDialog } from "./LookDialog";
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
  const [choice, choose] = useState<number>();
  const close = () => {
    deviceStorage.set("funfacts-intro", true);
    setOpen(false);
  };
  const won = choice === 1;
  return (
    <>
      <button
        className="link"
        onClick={() => {
          choose(undefined);
          setOpen(true);
        }}
      >
        {t("rules")}
      </button>
      <Dialog id="tutorial" open={open} onClose={close}>
        <h2 className="big" id="tutorial-title">
          {t("demoTitle")}
        </h2>
        <p>{t("demoIntro")}</p>
        <p aria-live="polite">{t(won ? "demoWin" : choice === undefined ? "demoPlace" : "demoRetry")}</p>
        {[12, 5, 2, null].map((n, i) => (
          <div key={i}>
            {choice === i ? (
              <div className="demo self">
                <Creature look={session.look} />
                {t("you")} · 8
              </div>
            ) : (
              !won && (
                <button className="gap" aria-label={t("demoGap", { n: i + 1 })} onClick={() => choose(i)}>
                  ＋
                </button>
              )
            )}
            {n && (
              <div className="demo">
                <Creature look={4356 + i * 8704} />
                {["Alex", "Kim", "Sam"][i]} · {n}
              </div>
            )}
          </div>
        ))}
        <div className="stack">
          <button className="primary big" onClick={close}>
            {t("close")}
          </button>
        </div>
      </Dialog>
    </>
  );
}
