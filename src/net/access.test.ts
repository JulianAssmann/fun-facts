import { expect, test } from "vitest";
import { validCode } from "./access";
test("join codes use the same format as invitation fragments", () => {
  for (const code of ["abcd", "r7kp3n6g", "lock-ab12"]) expect(validCode(code)).toBe(true);
  for (const code of ["", "abc", "lock-", "a/bc", "ab cd", "x".repeat(21)]) expect(validCode(code)).toBe(false);
});
