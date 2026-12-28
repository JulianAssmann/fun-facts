import { useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, SyntheticEvent } from "react";
import { MAX_QUESTION } from "../game/state";
import { questionIdeas, t } from "../i18n";
import type { Session } from "../session";

export function AskForm({ session }: { session: Session }) {
  const [text, setText] = useState(session.drafts.question);
  const [suggested, setSuggested] = useState(false);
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

  const suggest = () => {
    const idea = pickIdea(session.seenQuestions);
    if (!idea) return;
    write(idea);
    setSuggested(true);
  };
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (text.trim()) session.askQuestion(text);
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
      <button id="inspire" className="link" type="button" onClick={suggest}>
        {t(suggested ? "inspireMore" : "inspire")}
      </button>
    </form>
  );
}

/** A random ready-made question. None comes twice until all have been seen. */
function pickIdea(seen: Set<string>): string | undefined {
  const ideas = questionIdeas();
  if (ideas.every((idea) => seen.has(idea))) seen.clear();
  const unseen = ideas.filter((idea) => !seen.has(idea));
  const idea = unseen[Math.floor(Math.random() * unseen.length)];
  if (idea) seen.add(idea);
  return idea;
}
