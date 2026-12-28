import assert from "node:assert/strict";
import { test } from "vitest";
import { parseAnswer } from "./answers";

test("answers in German and English notation", () => {
  const cases = { "7,5": 7.5, 7.5: 7.5, "1.500": 1500, "1,500,000": 1500000, " 1 500 ": 1500, "-3": -3, 0: 0 };
  for (const [text, value] of Object.entries(cases)) assert.equal(parseAnswer(text), value, text);
  for (const text of ["", "x", "12a", "1..2", "--1"]) assert.equal(parseAnswer(text), null, text);
});
