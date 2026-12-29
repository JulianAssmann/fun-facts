import assert from "node:assert/strict";
import { test } from "vitest";
import { parseAnswer } from "./answers";

test("answers in German and English notation", () => {
  const cases = { "7,5": 7.5, 7.5: 7.5, "1.500": 1500, "1,500,000": 1500000, " 1 500 ": 1500, "-3": -3, 0: 0 };
  for (const [text, value] of Object.entries(cases)) assert.equal(parseAnswer(text), value, text);
  for (const text of ["", "x", "12a", "1..2", "--1"]) assert.equal(parseAnswer(text), null, text);
});
test("decimals and grouping agree with the language", () => {
  for (const [locale, text, value] of [
    ["de", "0,125", 0.125],
    ["en", "0.125", 0.125],
    ["en", "1.500", 1.5],
    ["de", "1,500", 1.5],
    ["de", "1.234,56", 1234.56],
    ["en", "1,234.56", 1234.56],
    ["en", "1.0001", null],
    ["de", "1 2", null],
  ] as const)
    assert.equal(parseAnswer(text, locale), value);
});
