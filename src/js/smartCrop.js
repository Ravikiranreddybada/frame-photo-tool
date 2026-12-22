import { cropGeometry } from "./cropper.js";
// Pure framing rules. Boxes are fractions of the photo, so they survive scaling.
const FACE_ANCHOR = 0.4; // Leaves headroom: faces sit slightly above the middle.
const MIN_RELATIVE_FACE_AREA = 0.15; // Ignore small faces in the background.
const MIN_SUBJECT_GAIN = 0.15; // A subject crop must clearly beat the center.
const SAME_FACE_OVERLAP = 0.5;
const CENTER = 0.5;
const area = (box) => box.width * box.height;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

function union(a, b) {
  const x = Math.min(a.x, b.x),
    y = Math.min(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  };
}
// A crop without spare source pixels cannot move, so detection has no value.
export function canReposition(width, height, preset) {
  const g = cropGeometry(width, height, preset);
  return width - g.cropWidth >= 1 || height - g.cropHeight >= 1;
}
function overlap(a, b) {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  if (width <= 0 || height <= 0) return 0;
  return (width * height) / Math.min(area(a), area(b));
}
// Two passes can find one face twice. Keep the most certain box.
export function mergeFaces(faces) {
  return [...faces]
    .sort((a, b) => b.score - a.score)
    .reduce(
      (kept, face) =>
        kept.some((other) => overlap(other, face) > SAME_FACE_OVERLAP)
          ? kept
          : [...kept, face],
      [],
    );
}
// Start with the largest face, then add others while the group still fits.
export function focusFromFaces(faces, width, height, preset) {
  if (!faces.length) return null;
  const g = cropGeometry(width, height, preset);
  const [largest, ...rest] = [...faces].sort((a, b) => area(b) - area(a));
  const group = rest
    .filter((face) => area(face) >= area(largest) * MIN_RELATIVE_FACE_AREA)
    .reduce(
      (current, face) => {
        const box = union(current.box, face);
        const fits =
          box.width * width <= g.cropWidth &&
          box.height * height <= g.cropHeight;
        return fits ? { box, count: current.count + 1 } : current;
      },
      { box: largest, count: 1 },
    );
  return {
    kind: "face",
    count: group.count,
    total: faces.length,
    ...group.box,
  };
}
// Scored crops come from smartcrop. Prefer the center unless one clearly wins.
export function focusFromScores(crops, width, height) {
  if (!crops.length) return null;
  const distance = (c) =>
    Math.hypot(c.x + c.width / 2 - width / 2, c.y + c.height / 2 - height / 2);
  const best = crops.reduce((a, b) => (b.score.total > a.score.total ? b : a));
  const center = crops.reduce((a, b) => (distance(b) < distance(a) ? b : a));
  const gain = best.score.total - center.score.total;
  if (gain <= Math.abs(center.score.total) * MIN_SUBJECT_GAIN) return null;
  return {
    kind: "subject",
    x: best.x / width,
    y: best.y / height,
    width: best.width / width,
    height: best.height / height,
  };
}
function axisPosition(start, size, total, cropSize, anchor) {
  const margin = total - cropSize;
  if (margin < 1) return CENTER;
  const middle = start + size / 2;
  // When the focus fits, never let the anchor push part of it out of frame.
  const offset =
    size <= cropSize
      ? clamp(middle - cropSize * anchor, start + size - cropSize, start)
      : middle - cropSize / 2;
  return clamp(offset / margin, 0, 1);
}
export function positionFor(focus, width, height, preset, zoom = 1) {
  if (!focus) return { x: CENTER, y: CENTER };
  const g = cropGeometry(width, height, preset, { zoom });
  return {
    x: axisPosition(
      focus.x * width,
      focus.width * width,
      width,
      g.cropWidth,
      CENTER,
    ),
    y: axisPosition(
      focus.y * height,
      focus.height * height,
      height,
      g.cropHeight,
      focus.kind === "face" ? FACE_ANCHOR : CENTER,
    ),
  };
}
