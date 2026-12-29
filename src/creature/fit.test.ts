import assert from "node:assert/strict";
import { test } from "vitest";
import { accessoryTransform, BODY_FITS, faceTransform } from "./fit";
import { BODIES, EXTRAS } from "./shapes";

test("each body has a layout for the face and all existing accessories", () => {
  assert.equal(BODY_FITS.length, BODIES.length);
  for (let body = 0; body < BODIES.length; body++) {
    assert.match(faceTransform(body), /^translate\(/);
    assert.equal(accessoryTransform(body, 0), undefined);
    for (let extra = 1; extra < EXTRAS.length; extra++) {
      const transform = accessoryTransform(body, extra);
      assert.match(transform!, /^translate\(/);
      assert.doesNotMatch(transform!, /NaN|undefined|Infinity/);
    }
  }
});
