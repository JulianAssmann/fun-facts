import assert from "node:assert/strict";
import { afterEach, test } from "vitest";
import { MAX_QUESTION } from "../game/state";
import { questionIdeas, setLanguage, t } from ".";
import translations from "./translations.json";

const { de: standard, ...others } = translations;
const placeholders = (text: string) => [...text.matchAll(/\{\w+\}/g)].map(String).sort();
const strings = (entries: object) =>
  Object.entries(entries).filter((entry): entry is [string, string] => typeof entry[1] === "string");

afterEach(() => setLanguage("de"));

test.each(Object.entries(others))("%s has the same texts and placeholders as the default language", (_, texts) => {
  const expected = Object.fromEntries(strings(standard));
  const actual = Object.fromEntries(strings(texts));
  assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort());
  for (const [key, text] of Object.entries(actual)) {
    assert.deepEqual(placeholders(text), placeholders(expected[key]!), key);
  }
});

test("suggested questions fit the field and don't repeat", () => {
  for (const { ideas } of Object.values(translations)) {
    assert.equal(new Set(ideas).size, ideas.length);
    for (const idea of ideas) assert.ok(idea.length <= MAX_QUESTION, idea);
  }
});

test("plurals, placeholders and switching languages", () => {
  assert.deepEqual([t("rounds", { n: 1 }), t("rounds", { n: 2 })], ["1 Runde", "2 Runden"]);
  assert.equal(t("questionFrom", { name: "Ana" }), "Frage von Ana");
  setLanguage("en");
  assert.equal(t("questionFrom", { name: "Ana" }), "Question from Ana");
  assert.equal(questionIdeas(), translations.en.ideas);
  setLanguage("xx");
  assert.equal(t("close"), "Close", "unknown languages are ignored");
});
