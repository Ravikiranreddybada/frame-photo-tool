import { test } from "node:test";
import assert from "node:assert/strict";
import { cropGeometry, dragPosition } from "../src/js/cropper.js";
import { DEFAULT_PRESET } from "../src/js/presets.js";

const source = { width: 3000, height: 2000 };
const center = { x: 0.5, y: 0.5, zoom: 1, smart: true };
test("dragging moves the photo with the pointer and stops at the edge", () => {
  const preset = DEFAULT_PRESET;
  const next = dragPosition(center, source, preset, 0.25, 0);
  assert.ok(next.x < 0.5);
  assert.equal(next.y, 0.5);
  assert.equal(next.smart, false);
  assert.equal(center.x, 0.5); // The input is not changed.
  assert.equal(dragPosition(center, source, preset, 9, 0).x, 0);
  assert.equal(dragPosition(center, source, preset, -9, 0).x, 1);
});
