import assert from "node:assert/strict";
import { test } from "vitest";
import { gazeDirection } from "./motion";

test("the gaze follows the target without exceeding the pupil's safe travel", () => {
  assert.deepEqual(gazeDirection(0, 0), { x: 0, y: 0 });
  assert.deepEqual(gazeDirection(-100, 0), { x: -1, y: 0 });
  assert.deepEqual(gazeDirection(0, 100), { x: 0, y: 1 });
  assert.deepEqual(gazeDirection(14, -14), { x: 0.5, y: -0.5 });
  const direction = gazeDirection(100, -100);
  assert.ok(Math.hypot(direction.x, direction.y) <= 1);
});
