import { Fragment, useState } from "react";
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
  const players = [
    { name: "Alex", look: 4, value: 12 },
    { name: "Kim", look: 8708, value: 5 },
    { name: "Sam", look: 17412, value: 2 },
  ];
  const answer = (
    <div className="demo self">
      <Creature look={session.look} outlined />
      {t(won ? "you" : "demoAnswer")}
      <strong className="big">8</strong>
    </div>
  );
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
        <div className="demoPrompt">
          <div className="demoHeader">
            <span>{t("demoRound")}</span>
            <button type="button" onClick={close} aria-label={t("close")}>
              <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
                <path d="M6 6 18 18M6 18 18 6" />
              </svg>
            </button>
          </div>
          <h2 className="big" id="tutorial-title">
            {t("demoTitle")}
          </h2>
          {!won && (
            <>
              <p>{t("demoIntro")}</p>
              {answer}
            </>
          )}
          <p className="demoHint" role="status">
            {t(won ? "demoWin" : choice === undefined ? "demoPlace" : "demoRetry")}
          </p>
        </div>
        <div className={won ? "demoBoard complete" : "demoBoard"}>
          {[...players, null].map((player, i) => (
            <Fragment key={i}>
              {won ? (
                i === choice && answer
              ) : (
                <button type="button" className="gap" aria-label={t("demoGap", { n: i + 1 })} onClick={() => choose(i)}>
                  <span aria-hidden="true">{choice === i ? "×" : "+"}</span>
                </button>
              )}
              {player && (
                <div className="demo">
                  <Creature look={player.look} />
                  {player.name}
                  <strong className="big">{player.value}</strong>
                </div>
              )}
            </Fragment>
          ))}
        </div>
        {won && (
          <button type="button" className="primary big" autoFocus onClick={close}>
            {t("demoDone")}
          </button>
        )}
      </Dialog>
    </>
  );
}
