import { useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, SyntheticEvent } from "react";
import { MAX_QUESTION } from "../game/state";
import { catalog, suggestions, localized } from "../game/packs";
import { t } from "../i18n";
import type { Session } from "../session";

export function AskForm({ session }: { session: Session }) {
  const [text, setText] = useState(session.drafts.question);
  const [offset, setOffset] = useState(() => Math.floor(Math.random() * catalog.length));
  const { game } = session;
  const choices = suggestions(game.pack, game.history.length, game.used, offset);
  const field = useRef<HTMLTextAreaElement>(null);

  const write = (value: string) => {
    session.drafts.question = value;
    setText(value);
  };

  // The field grows with the text.
  useLayoutEffect(() => {
    const fit = () => {
      const element = field.current!;
      element.style.height = "0";
      element.style.height = `${element.scrollHeight + 6}px`;
    };
    fit();
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, [text]);

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (text.trim()) session.askQuestion(text, catalog.find((q) => localized(q.id, "") === text)?.id ?? null);
    else field.current?.focus();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" && !event.nativeEvent.isComposing) submit(event);
  };

  return (
    <form id="ask" onSubmit={submit}>
      <textarea
        id="idea"
        ref={field}
        rows={1}
        maxLength={MAX_QUESTION}
        aria-label={t("askLabel")}
        placeholder={t("askExample")}
        value={text}
        onChange={(event) => write(event.target.value)}
        onKeyDown={onKeyDown}
      />
      <button id="suggest" className="big">
        {t("ask")}
      </button>
      <div className="deck">
        <strong>{t("choices")}</strong>
        {choices.map((q) => (
          <button
            type="button"
            aria-pressed={text === localized(q.id, "")}
            key={q.id}
            onClick={() => {
              write(localized(q.id, ""));
              field.current?.scrollIntoView({ block: "center" });
            }}
          >
            {localized(q.id, "")}
          </button>
        ))}
        <button id="inspire" className="link" type="button" onClick={() => setOffset(offset + 3)}>
          {t("shuffle")}
        </button>
      </div>
    </form>
  );
}
