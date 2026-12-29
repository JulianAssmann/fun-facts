import { useEffect, useRef, useState } from "react";
import { ideaFor, fits } from "../game/packs";
import type { SyntheticEvent } from "react";
import { parseAnswer } from "../game/answers";
import { PrivateNumber } from "./PrivateNumber";
import { currentLanguage, t } from "../i18n";
import type { Session } from "../session";

/** The field for a secret answer. Once it is locked in, the answer itself takes its place. */
export function AnswerForm({ session }: { session: Session }) {
  const [editing, setEditing] = useState(false);
  const locked = session.hasAnswered && session.answer;

  if (locked && !editing) {
    return (
      <div id="answered">
        <span>{t("answerLabel")}</span>
        <strong id="mine">
          <PrivateNumber value={locked.value} />
        </strong>
        <button id="edit" type="button" onClick={() => setEditing(true)}>
          {t("change")}
        </button>
      </div>
    );
  }
  return <AnswerField session={session} editing={editing} onDone={() => setEditing(false)} />;
}

interface FieldProps {
  session: Session;
  /** Whether there is an answer already, which stays valid until a new one is locked in. */
  editing: boolean;
  onDone: () => void;
}

function AnswerField({ session, editing, onDone }: FieldProps) {
  const [text, setText] = useState(session.drafts.answer);
  const [invalid, setInvalid] = useState(false);
  const idea = ideaFor(session.game.idea);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) field.current?.select();
  }, [editing]);

  const write = (value: string) => {
    session.drafts.answer = value;
    setText(value);
    setInvalid(false);
  };
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    const value = parseAnswer(text, currentLanguage());
    if (value === null) {
      setInvalid(true);
      field.current?.focus();
      return;
    }
    if (!fits(session.game.idea, value)) {
      setInvalid(true);
      field.current?.focus();
      return;
    }
    session.giveAnswer(value);
    onDone();
  };

  return (
    <form id="form" onSubmit={submit}>
      {idea && <span className="unit">{idea.unit ? t(idea.unit) : t(idea.type)}</span>}
      {idea?.type === "scale" && (
        <input
          type="range"
          min="0"
          max="100"
          value={Number(text) || 0}
          aria-label={t("scale")}
          onChange={(e) => write(e.target.value)}
        />
      )}
      <input
        id="num"
        ref={field}
        inputMode={idea && idea.type !== "decimal" ? "numeric" : "decimal"}
        autoComplete="off"
        maxLength={12}
        aria-label={t("answerLabel")}
        aria-invalid={invalid}
        placeholder={t("answerPlaceholder")}
        value={text}
        onChange={(event) => write(event.target.value)}
      />
      <button id="lock" className="big">
        {t("answerLock")}
      </button>
      {editing && (
        <button
          id="keep"
          type="button"
          className="link"
          onClick={() => {
            session.drafts.answer = String(session.answer?.value ?? "");
            onDone();
          }}
        >
          {t("cancel")}
        </button>
      )}
      {invalid && (
        <p id="invalid" role="alert">
          {t(idea && idea.unit !== "degrees" ? idea.type : "answerInvalid")}
        </p>
      )}
    </form>
  );
}
