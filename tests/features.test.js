import { test } from "node:test";
import assert from "node:assert/strict";
import { cropGeometry, dragPosition } from "../src/js/cropper.js";
import { checkPhoto, checkSummary } from "../src/js/photoCheck.js";
import { measurePhoto } from "../src/js/photoStats.js";
import { getPreset, presetList } from "../src/js/presets.js";

const source = { width: 3000, height: 2000 };
const center = { x: 0.5, y: 0.5, zoom: 1, smart: true };
test("every preset gives its exact shape and reaches its minimum pixels", () => {
  for (const { id } of presetList()) {
    const preset = getPreset(id);
    const g = cropGeometry(4000, 3000, preset);
    assert.equal(g.width * preset.ratio[1], g.height * preset.ratio[0], id);
    assert.ok(g.width >= preset.minWidth && g.height >= preset.minHeight, id);
    assert.ok(g.height <= preset.maxHeight, id);
  }
  const exam = cropGeometry(4000, 3000, getPreset("exam-form"));
  assert.deepEqual([exam.width, exam.height], [200, 230]);
});
test("an unknown preset falls back to the assignment default", () => {
  assert.equal(getPreset("nope").id, "standard");
  assert.equal(getPreset("standard").maxBytes, 2_000_000);
});
test("dragging moves the photo with the pointer and stops at the edge", () => {
  const preset = getPreset("standard");
  const next = dragPosition(center, source, preset, 0.25, 0);
  assert.ok(next.x < 0.5);
  assert.equal(next.y, 0.5);
  assert.equal(next.smart, false);
  assert.equal(center.x, 0.5); // The input is not changed.
  assert.equal(dragPosition(center, source, preset, 9, 0).x, 0);
  assert.equal(dragPosition(center, source, preset, -9, 0).x, 1);
});

const pixels = (paint, size = 200) => {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const v = paint(i % size, Math.floor(i / size));
    data.set([v, v, v, 255], i * 4);
  }
  return { data, width: size, height: size };
};
test("measures brightness, and hard edges as sharper than soft ones", () => {
  const hard = measurePhoto(pixels((x) => (x % 8 < 4 ? 40 : 200)));
  const soft = measurePhoto(
    pixels((x) => 120 + 80 * Math.sin((x / 40) * Math.PI)),
  );
  assert.ok(hard.sharpness > 50 && soft.sharpness < 50);
  assert.ok(Math.abs(hard.brightness - 120) < 1);
  assert.equal(measurePhoto(pixels(() => 9, 10)).sharpness, null);
});

const face = { x: 0.45, y: 0.3, width: 0.1, height: 0.15 };
const check = (changes = {}, id = "standard") => {
  const preset = getPreset(id);
  return checkPhoto({
    bytes: 40_000,
    width: 1332,
    height: 1998,
    stats: { brightness: 120, sharpness: 300 },
    faces: [face],
    faceCheckFailed: false,
    source,
    crop: cropGeometry(source.width, source.height, preset),
    preset,
    ...changes,
  });
};
const status = (checks, id) => checks.find((c) => c.id === id)?.status;
test("a good photo passes every check", () => {
  assert.equal(checkSummary(check()), "All 5 checks passed");
});
test("each problem is reported on its own check", () => {
  for (const [changes, id, preset] of [
    [{ bytes: 2_000_000 }, "size"],
    [{ bytes: 10_000 }, "size", "exam-form"],
    [{ width: 200, height: 300 }, "pixels"],
    [{ stats: { brightness: 120, sharpness: 5 } }, "sharpness"],
    [{ stats: { brightness: 10, sharpness: 300 } }, "light"],
    [{ stats: { brightness: 250, sharpness: 300 } }, "light"],
    [{ faces: [{ ...face, x: 0 }] }, "face"],
    [{ faceCheckFailed: true, faces: [] }, "face"],
    [{ faces: [] }, "face", "us-visa"],
    [{ faces: [face, { ...face, x: 0.4 }] }, "face", "us-visa"],
  ]) {
    const checks = check(changes, preset);
    assert.equal(status(checks, id), "warn", id);
    assert.equal(checks.filter((c) => c.status === "warn").length, 1, id);
  }
});
test("a photo without people is fine for the default preset", () => {
  assert.equal(status(check({ faces: [] }), "face"), undefined);
});
