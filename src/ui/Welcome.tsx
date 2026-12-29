import { useState } from "react";
import { changePart, colourOf } from "../creature/look";
import { Creature } from "../creature/Creature";
import { t } from "../i18n";
import type { RoomAccess } from "../net/access";
import type { Session } from "../session";
import { deviceStorage } from "../storage";
import { PlacementBoard, TRAY } from "./Board";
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

const examples = [
  { name: "Alex", look: 4, answer: 12 },
  { name: "Kim", look: 8708, answer: 5 },
  { name: "Sam", look: 17412, answer: 2 },
];

function Practice({ look, close }: { look: number; close: () => void }) {
  const [position, setPosition] = useState<number | null>(null);
  const [checked, check] = useState(false);
  const won = checked && position === 1;
  const move = (index: number) => {
    check(false);
    setPosition(index);
  };
  const names = examples.map((p) => p.name);
  const items = [
    ...examples.map((p, i) => ({
      ...p,
      id: p.name,
      order: 2 * i + 2,
      kind: "",
      revealed: true,
      // Keep the player easy to spot when their chosen colour matches an example.
      look: colourOf(p.look) === colourOf(look) ? changePart(p.look, 1, 1) : p.look,
    })),
    {
      id: "self",
      name: t("you"),
      look,
      answer: 8,
      order: position === null ? TRAY : position * 2 + 1,
      kind: won ? "right" : position === null ? "mine tray" : "mine",
      revealed: true,
    },
  ];
  return (
    <>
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
        <p className="demoHint" role="status">
          {t(won ? "demoWin" : checked ? "demoRetry" : "demoPlace")}
        </p>
      </div>
      <PlacementBoard
        items={items}
        others={names}
        preview={position}
        me="self"
        move={won ? undefined : move}
        size={items.length}
        revision={0}
        practice
      />
      <div className="demoActions">
        {won ? (
          <button className="primary big" type="button" autoFocus onClick={close}>
            {t("demoDone")}
          </button>
        ) : (
          <>
            <button
              type="button"
              className="outline"
              aria-label={t("up")}
              disabled={position === 0}
              onClick={() => move(position === null ? names.length : position - 1)}
            >
              ↑
            </button>
            <button
              type="button"
              className="outline"
              aria-label={t("down")}
              disabled={position === null || position === names.length}
              onClick={() => move((position ?? 0) + 1)}
            >
              ↓
            </button>
            <button type="button" className="primary big" disabled={position === null} onClick={() => check(true)}>
              {t("place")}
            </button>
          </>
        )}
      </div>
    </>
  );
}
