import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { changePart, colourOf } from "../creature/look";
import { Creature } from "../creature/Creature";
import { parseAnswer } from "../game/answers";
import { pauseAfter, revealAt } from "../game/reveal";
import { currentLanguage, t } from "../i18n";
import type { TextKey } from "../i18n";
import { PlacementBoard, TRAY } from "./Board";

const examples = [
  { id: "alex", name: "Alex", look: 4, answer: 12 },
  { id: "kim", name: "Kim", look: 8708, answer: 5 },
  { id: "sam", name: "Sam", look: 17412, answer: 2 },
];
const others = examples.map(({ id }) => id);
type Step = 1 | 2 | 3 | 4 | 5;
const titles: TextKey[] = ["demoAskTitle", "demoAnswerTitle", "demoPlaceTitle", "demoRevealTitle", "demoScoreTitle"];

export function Practice({ look, close }: { look: number; close: () => void }) {
  const [step, setStep] = useState<Step>(1);
  const [draft, setDraft] = useState("8");
  const [answer, setAnswer] = useState(8);
  const [invalid, setInvalid] = useState(false);
  const [position, setPosition] = useState<number | null>(null);
  const [revealStep, setRevealStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef<Step>(1);

  // A local, fictional round. No change to the actual room or its score.
  const round = useMemo(() => {
    const line = [...others];
    if (position !== null) line.splice(position, 0, "self");
    const entries = Object.fromEntries([...examples, { id: "self", name: "", look: 0, answer }].map((p) => [p.id, p]));
    return { line, entries };
  }, [answer, position]);
  const reveal = revealAt(round, revealStep);
  const revealing = step === 4 || step === 5;
  const done = revealing && reveal.stage === "done";

  useEffect(() => {
    if (step !== 4 || !playing) return;
    const pause = pauseAfter(round, revealStep);
    if (pause === null) return;
    const timer = setTimeout(() => setRevealStep((n) => n + 1), pause);
    return () => clearTimeout(timer);
  }, [step, playing, round, revealStep]);

  // Focus the new page, without jumping as numbers flip and points appear.
  useLayoutEffect(() => {
    if (step === previousStep.current) return;
    previousStep.current = step;
    title.current?.focus({ preventScroll: true });
    const dialog = title.current?.closest("dialog");
    if (dialog) dialog.scrollTop = 0;
  }, [step]);

  const go = (next: Step) => {
    if (next !== 5) {
      setPlaying(false);
      setRevealStep(0);
    }
    setInvalid(false);
    setStep(next);
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = parseAnswer(draft, currentLanguage());
    if (value === null || !Number.isInteger(value) || value < 0 || value > 999) {
      setInvalid(true);
      return;
    }
    setAnswer(value);
    setPosition(null);
    go(3);
  };
  const examplePlayers = examples.map((p) => ({
    ...p,
    look: colourOf(p.look) === colourOf(look) ? changePart(p.look, 1, 1) : p.look,
  }));
  const items = [...examplePlayers, { id: "self", name: t("you"), look, answer }].map((p) => {
    const shown = revealing && reveal.shown.has(p.id);
    const mine = p.id === "self" && step === 3;
    return {
      ...p,
      answer: shown || mine ? p.answer : null,
      revealed: shown,
      order: p.id === "self" && position === null ? TRAY : 2 * round.line.indexOf(p.id) + 1,
      kind: revealing
        ? reveal.counted.has(p.id)
          ? "right"
          : reveal.outliers.has(p.id)
            ? "wrong"
            : ""
        : mine
          ? position === null
            ? "mine tray"
            : "mine"
          : "",
    };
  });

  const message =
    step === 4
      ? !playing
        ? t("demoAdjust")
        : reveal.stage === "numbers"
          ? t("revealing")
          : reveal.stage === "outliers"
            ? t("outOfLine", { n: reveal.outliers.size })
            : reveal.stage === "counting"
              ? t("counting")
              : t("demoRevealDone", { points: reveal.counted.size, max: round.line.length })
      : step === 5
        ? t("demoScoring")
        : t(step === 1 ? "demoAsk" : step === 2 ? "demoAnswer" : "demoPlace");

  return (
    <div className="practice" data-step={step}>
      <div className="demoHeader">
        {step > 1 && (
          <button type="button" className="demoBack" aria-label={t("demoBack")} onClick={() => go((step - 1) as Step)}>
            <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
              <path d="m15 6-6 6 6 6" />
            </svg>
          </button>
        )}
        <span>{t("demoProgress", { i: step, total: titles.length })}</span>
        <button type="button" onClick={close} aria-label={t("close")}>
          <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
            <path d="M6 6 18 18M6 18 18 6" />
          </svg>
        </button>
      </div>
      <div className="demoPrompt">
        <h2 className="big" id="tutorial-title" ref={title} tabIndex={-1}>
          {t(titles[step - 1]!)}
        </h2>
        <p className="demoHint" role={step === 4 ? "status" : undefined}>
          {message}
        </p>
        {step >= 3 && <p className="demoQuestion">{t("demoTitle")}</p>}
      </div>
      {step <= 2 && (
        <div className="demoExample">
          <div className="demoAsker">
            <Creature look={examplePlayers[0]!.look} outlined />
            <span>{t("questionFrom", { name: "Alex" })}</span>
          </div>
          <strong className="big">{t("demoTitle")}</strong>
          {step === 2 && (
            <form id="practiceAnswer" onSubmit={submit}>
              <input
                aria-label={t("answerLabel")}
                aria-invalid={invalid}
                inputMode="numeric"
                autoComplete="off"
                maxLength={3}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  setInvalid(false);
                }}
              />
              <button type="submit" className="primary big">
                {t("answerLock")}
              </button>
              {invalid && <p role="alert">{t("demoInvalid")}</p>}
            </form>
          )}
        </div>
      )}
      {step >= 3 && (
        <div className="demoBoard">
          {revealing && (
            <div className="demoScore" role="status">
              <span>{t("demoTeamScore")}</span>
              <strong className={reveal.counted.size ? "bump" : ""} key={reveal.counted.size}>
                {reveal.counted.size} / {round.line.length}
              </strong>
            </div>
          )}
          <PlacementBoard
            items={items}
            others={others}
            preview={position}
            me="self"
            move={step === 3 ? setPosition : undefined}
            size={items.length}
            revision={step}
            practice
          />
        </div>
      )}
      <div className="demoActions">
        {step === 1 && (
          <button type="button" className="primary big" onClick={() => go(2)}>
            {t("demoNext")}
          </button>
        )}
        {step === 2 && <p className="demoSecret">{t("demoSecret")}</p>}
        {step === 3 && (
          <>
            <button
              type="button"
              className="outline"
              aria-label={t("up")}
              disabled={position === 0}
              onClick={() => setPosition(position === null ? others.length : position - 1)}
            >
              ↑
            </button>
            <button
              type="button"
              className="outline"
              aria-label={t("down")}
              disabled={position === null || position === others.length}
              onClick={() => setPosition((position ?? 0) + 1)}
            >
              ↓
            </button>
            <button type="button" className="primary big" disabled={position === null} onClick={() => go(4)}>
              {t("place")}
            </button>
          </>
        )}
        {step === 4 && (
          <button
            type="button"
            className="primary big"
            disabled={playing && !done}
            onClick={() => (done ? go(5) : setPlaying(true))}
          >
            {t(done ? "demoScoreTitle" : playing ? "demoRevealing" : "demoReveal")}
          </button>
        )}
        {step === 5 && (
          <>
            <button
              type="button"
              className="outline demoAgain"
              onClick={() => {
                setPosition(null);
                go(3);
              }}
            >
              {t("demoAgain")}
            </button>
            <button type="button" className="primary big" onClick={close}>
              {t("demoDone")}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
