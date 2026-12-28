import { useRef, useState } from "react";
import type { SyntheticEvent } from "react";
import { parseAnswer } from "../game/answers";
import { t } from "../i18n";
import type { Session } from "../session";

export function AnswerForm({ session }: { session: Session }) {
  const [text, setText] = useState(session.drafts.answer);
  const [invalid, setInvalid] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  const write = (value: string) => {
    session.drafts.answer = value;
    setText(value);
    setInvalid(false);
  };
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    const value = parseAnswer(text);
    if (value === null) {
      setInvalid(true);
      field.current?.focus();
      return;
    }
    write("");
    field.current?.blur();
    session.giveAnswer(value);
  };

  return (
    <form id="form" onSubmit={submit}>
      <input
        id="num"
        ref={field}
        inputMode="decimal"
        autoComplete="off"
        maxLength={12}
        aria-label={t("answerLabel")}
        aria-invalid={invalid}
        value={text}
        onChange={(event) => write(event.target.value)}
      />
      <button id="lock" className="big">
        {t(session.hasAnswered ? "change" : "answerLock")}
      </button>
      {invalid && (
        <p id="invalid" role="alert">
          {t("answerInvalid")}
        </p>
      )}
    </form>
  );
}
