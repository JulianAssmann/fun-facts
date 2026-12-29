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
  { id: "alex", name: "Alex", look: 4, answer: 2, firstAnswer: 14 },
  { id: "kim", name: "Kim", look: 8708, answer: 12, firstAnswer: 6 },
  { id: "sam", name: "Sam", look: 17412, answer: 5, firstAnswer: 1 },
];
const others = examples.map(({ id }) => id);
// In the first-player example, the peers insert their names one at a time.
const initialLine = ["alex", "kim", "self", "sam"];
const initialPosition = initialLine.indexOf("self");
type Step = 1 | 2 | 3 | 4 | 5 | 6;
const titles: TextKey[] = [
  "demoAskTitle",
  "demoAnswerTitle",
  "demoPlaceTitle",
  "demoAdjustTitle",
  "demoRevealTitle",
  "demoScoreTitle",
];

export function Practice({ look, close }: { look: number; close: () => void }) {
  const [step, setStep] = useState<Step>(1);
  // Start with the common case: someone else asked and started the line.
  const [first, setFirst] = useState(false);
  const [draft, setDraft] = useState("8");
  const [answer, setAnswer] = useState(8);
  const [invalid, setInvalid] = useState(false);
  // In the first-player example, null means the line has not been started yet.
  const [joined, setJoined] = useState<number | null>(null);
  const [position, setPosition] = useState<number | null>(null);
  // Alex's scripted preview follows the same gaps as a real drag.
  const [otherPreview, setOtherPreview] = useState<number | null>(null);
  const [otherFinished, setOtherFinished] = useState(false);
  const [revealStep, setRevealStep] = useState(0);
  const title = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef<Step>(1);

  // A local, fictional round. No change to the actual room or its score.
  const round = useMemo(() => {
    const line = [...others];
    if (position !== null) line.splice(position, 0, "self");
    // Alex started the line, but the other estimates convinced Alex to move to the bottom.
    // Moving Alex never changes the relative order of anyone else.
    if (!first && otherPreview !== null) {
      line.splice(line.indexOf("alex"), 1);
      line.splice(otherPreview, 0, "alex");
    }
    const peers = examples.map((p) => ({ ...p, answer: first ? p.firstAnswer : p.answer }));
    const entries = Object.fromEntries([...peers, { id: "self", name: "", look: 0, answer }].map((p) => [p.id, p]));
    return { line, entries };
  }, [answer, position, first, otherPreview]);
  const reveal = revealAt(round, revealStep);
  const revealing = step >= 5;
  const starting = first && step === 3 && joined === null;
  const joining = first && step === 3 && joined !== null && joined < others.length;
  const placing = !first && step === 3;
  const adjusting = first && step === 4;
  const watching = !first && step === 4;
  const myTurn = starting || placing || adjusting;
  const boardOthers = first && step === 3 ? others.slice(0, joined ?? 0) : others;
  const boardLine =
    first && step === 3 ? initialLine.filter((id) => id === "self" || boardOthers.includes(id)) : round.line;
  const question = t(first ? "demoFirstQuestion" : "demoTitle");
  const done = revealing && reveal.stage === "done";

  useEffect(() => {
    if (step !== 5) return;
    const pause = pauseAfter(round, revealStep);
    if (pause === null) return;
    const timer = setTimeout(() => setRevealStep((n) => n + 1), pause);
    return () => clearTimeout(timer);
  }, [step, round, revealStep]);

  useEffect(() => {
    if (!joining) return;
    const timer = setTimeout(() => setJoined((n) => (n ?? 0) + 1), 850);
    return () => clearTimeout(timer);
  }, [joining, joined]);

  useEffect(() => {
    if (!watching || otherFinished) return;
    // Show the pickup, then drag through each gap to a different position and release.
    const last = round.line.length - 1;
    const delay = otherPreview === null ? 700 : otherPreview === last ? 450 : 400;
    const timer = setTimeout(() => {
      if (otherPreview === null) setOtherPreview(round.line.indexOf("alex"));
      else if (otherPreview < last) setOtherPreview(otherPreview + 1);
      else setOtherFinished(true);
    }, delay);
    return () => clearTimeout(timer);
  }, [watching, otherFinished, otherPreview, round.line]);

  // Focus the new page, without jumping as numbers flip and points appear.
  useLayoutEffect(() => {
    if (step === previousStep.current) return;
    previousStep.current = step;
    title.current?.focus({ preventScroll: true });
    const dialog = title.current?.closest("dialog");
    if (dialog) dialog.scrollTop = 0;
  }, [step]);

  const go = (next: Step) => {
    if (next <= 4) {
      setRevealStep(0);
      setOtherPreview(null);
      setOtherFinished(false);
    }
    if (next === 3) {
      setJoined(null);
      setPosition(first ? initialPosition : null);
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
    go(3);
  };
  const examplePlayers = examples.map((p) => ({
    ...p,
    answer: round.entries[p.id]!.answer,
    look: colourOf(p.look) === colourOf(look) ? changePart(p.look, 1, 1) : p.look,
  }));
  const items = [...examplePlayers, { id: "self", name: t("you"), look, answer }]
    .filter((p) => boardLine.includes(p.id) || (p.id === "self" && placing))
    .map((p) => {
      const shown = revealing && reveal.shown.has(p.id);
      const mine = p.id === "self" && myTurn;
      const inTray = mine && placing && position === null;
      return {
        ...p,
        answer: shown || mine ? p.answer : null,
        revealed: shown,
        order: inTray ? TRAY : 2 * boardLine.indexOf(p.id) + 1,
        kind: revealing
          ? reveal.counted.has(p.id)
            ? "right"
            : reveal.outliers.has(p.id)
              ? "wrong"
              : ""
          : mine
            ? inTray
              ? "mine tray"
              : "mine"
            : watching && p.id === "alex"
              ? "ghost"
              : "",
      };
    });

  const message =
    step === 5
      ? reveal.stage === "numbers"
        ? t("revealing")
        : reveal.stage === "outliers"
          ? t("outOfLine", { n: reveal.outliers.size })
          : reveal.stage === "counting"
            ? t("counting")
            : t("demoRevealDone", { points: reveal.counted.size, max: round.line.length })
      : step === 6
        ? t("demoScoring")
        : step === 4
          ? t(adjusting ? "demoAdjust" : otherFinished ? "demoOtherMoved" : "demoOtherAdjust")
          : step === 3
            ? t(placing ? "demoRelativePlace" : starting ? "demoPlace" : joining ? "demoJoining" : "demoJoined")
            : t(step === 1 ? (first ? "demoAskFirst" : "demoAsk") : "demoAnswer");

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
        <p className="demoHint" role={step === 3 || watching || step === 5 ? "status" : undefined}>
          {message}
        </p>
        {step >= 3 && <p className="demoQuestion">{question}</p>}
      </div>
      {step <= 2 && (
        <div className="demoExample">
          <div className="demoAsker">
            <Creature look={first ? look : examplePlayers[0]!.look} outlined />
            <span>{first ? t("demoYourQuestion") : t("questionFrom", { name: "Alex" })}</span>
          </div>
          <strong className="big">{question}</strong>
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
          {first && step === 3 && (
            <div className="turnQueue">
              {starting && (
                <span title={t("you")}>
                  <Creature look={look} />
                </span>
              )}
              {examplePlayers.slice(joined ?? 0).map((p) => (
                <span key={p.id} title={p.name}>
                  <Creature look={p.look} />
                </span>
              ))}
            </div>
          )}
          <PlacementBoard
            items={items}
            others={boardOthers}
            preview={first && step === 3 ? boardLine.indexOf("self") : position}
            me="self"
            move={myTurn ? (index) => setPosition(placing || adjusting ? index : initialPosition) : undefined}
            size={examples.length + 1}
            revision={step}
            scriptedDrag={watching && otherPreview !== null && !otherFinished ? "alex" : undefined}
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
        {step === 3 && first && (
          <button
            type="button"
            className="primary big"
            disabled={joining}
            onClick={() => (starting ? setJoined(0) : go(4))}
          >
            {t(starting ? "placeFirst" : joining ? "demoJoiningButton" : "demoNext")}
          </button>
        )}
        {(placing || adjusting) && (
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
            <button
              type="button"
              className="primary big"
              disabled={position === null}
              onClick={() => go(placing ? 4 : 5)}
            >
              {t(placing ? "place" : position === initialPosition ? "stay" : "move")}
            </button>
          </>
        )}
        {watching && (
          <button type="button" className="primary big" disabled={!otherFinished} onClick={() => go(5)}>
            {t(otherFinished ? "demoReveal" : "demoWaitingForFirst")}
          </button>
        )}
        {step === 5 && (
          <button type="button" className="primary big" disabled={!done} onClick={() => go(6)}>
            {t(done ? "demoScoreTitle" : "demoRevealing")}
          </button>
        )}
        {step === 6 && (
          <>
            <button
              type="button"
              className="outline demoAgain"
              onClick={() => {
                if (first) setPosition(initialPosition);
                go(first ? 4 : 3);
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
      {step === 6 && (
        <button
          type="button"
          className="demoOtherRole link"
          onClick={() => {
            setFirst(!first);
            setDraft("8");
            setAnswer(8);
            go(1);
          }}
        >
          {t(first ? "demoTryRegular" : "demoTryFirst")}
        </button>
      )}
    </div>
  );
}
