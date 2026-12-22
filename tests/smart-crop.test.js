import { test } from "node:test";
import assert from "node:assert/strict";
import { cropGeometry } from "../src/js/cropper.js";
import {
  canReposition,
  focusFromFaces,
  focusFromScores,
  mergeFaces,
  positionFor,
} from "../src/js/smartCrop.js";
import { smartNote } from "../src/js/smartNote.js";

const face = (x, y, size = 0.1) => ({ x, y, width: size, height: size });
const cropFor = (w, h, focus, zoom = 1) =>
  cropGeometry(w, h, undefined, {
    zoom,
    ...positionFor(focus, w, h, undefined, zoom),
  });
const contains = (g, w, h, box) =>
  g.x <= box.x * w + 1 &&
  g.x + g.cropWidth >= (box.x + box.width) * w - 1 &&
  g.y <= box.y * h + 1 &&
  g.y + g.cropHeight >= (box.y + box.height) * h - 1;

test("an off-center face stays inside the crop at every edge", () => {
  for (const [w, h] of [
    [3000, 2000],
    [1500, 4000],
    [2000, 2000],
  ])
    for (const x of [0, 0.45, 0.9])
      for (const y of [0, 0.45, 0.9]) {
        const box = face(x, y);
        const focus = focusFromFaces([box], w, h);
        assert.ok(contains(cropFor(w, h, focus), w, h, box), `${w} ${x} ${y}`);
      }
});
test("a group that fits is kept together", () => {
  const faces = [face(0.6, 0.3), face(0.8, 0.35)];
  const focus = focusFromFaces(faces, 3000, 2000);
  assert.equal(focus.count, 2);
  const g = cropFor(3000, 2000, focus);
  for (const box of faces) assert.ok(contains(g, 3000, 2000, box));
});
test("a group that is too wide keeps the largest face whole", () => {
  const large = face(0.8, 0.3, 0.15);
  const focus = focusFromFaces([face(0, 0.3), large], 3000, 2000);
  assert.equal(focus.count, 1);
  assert.equal(
    smartNote({ focus }, { smart: true }),
    "Smart crop: framed around 1 of 2 faces.",
  );
  assert.ok(contains(cropFor(3000, 2000, focus), 3000, 2000, large));
});
test("small background faces do not move the crop", () => {
  const focus = focusFromFaces(
    [face(0.7, 0.3, 0.2), face(0.5, 0.3, 0.02)],
    3000,
    2000,
  );
  assert.equal(focus.count, 1);
});
test("faces keep headroom in tall photos", () => {
  const focus = focusFromFaces([face(0.45, 0.45)], 1000, 4000);
  const g = cropFor(1000, 4000, focus);
  assert.ok(Math.abs((0.5 * 4000 - g.y) / g.cropHeight - 0.4) < 0.01);
});
test("zoom keeps the face in frame", () => {
  const box = face(0.1, 0.2, 0.08);
  const focus = focusFromFaces([box], 3000, 2000);
  assert.ok(contains(cropFor(3000, 2000, focus, 3), 3000, 2000, box));
});
test("no faces and no focus fall back to center", () => {
  assert.equal(focusFromFaces([], 3000, 2000), null);
  assert.deepEqual(positionFor(null, 3000, 2000), { x: 0.5, y: 0.5 });
});
test("subject crop is used only when clearly better than center", () => {
  const crop = (x, total) => ({
    x,
    y: 0,
    width: 40,
    height: 60,
    score: { total },
  });
  assert.equal(
    focusFromScores([crop(0, 1), crop(24, 1), crop(50, 1)], 90, 60),
    null,
  );
  assert.equal(focusFromScores([], 90, 60), null);
  const focus = focusFromScores([crop(0, 9), crop(24, 1), crop(50, 1)], 90, 60);
  assert.equal(focus.kind, "subject");
  assert.ok(positionFor(focus, 900, 600).x < 0.05);
});
test("detection is skipped when the crop cannot move", () => {
  assert.equal(canReposition(2000, 3000), false);
  assert.equal(canReposition(3000, 2000), true);
});
test("one face found twice counts once, neighbors stay separate", () => {
  const a = { ...face(0.2, 0.2), score: 0.6 };
  const again = { ...face(0.21, 0.2, 0.12), score: 0.9 };
  const neighbor = { ...face(0.35, 0.2), score: 0.7 };
  assert.deepEqual(mergeFaces([a, again, neighbor]), [again, neighbor]);
});
