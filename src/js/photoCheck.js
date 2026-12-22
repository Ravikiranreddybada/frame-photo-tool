import { formatBytes } from "./download.js";
// Measured at 320 px wide on real portraits: sharp 275+, clear blur 11 or less.
const MIN_SHARPNESS = 60;
const MIN_BRIGHTNESS = 40;
const MAX_BRIGHTNESS = 238;
const EDGE_TOLERANCE = 0.005;
const pass = (id, text) => ({ id, status: "pass", text });
const warn = (id, text) => ({ id, status: "warn", text });

function insideCrop(face, g, source) {
  const slackX = source.width * EDGE_TOLERANCE,
    slackY = source.height * EDGE_TOLERANCE;
  return (
    face.x * source.width >= g.x - slackX &&
    face.y * source.height >= g.y - slackY &&
    (face.x + face.width) * source.width <= g.x + g.cropWidth + slackX &&
    (face.y + face.height) * source.height <= g.y + g.cropHeight + slackY
  );
}
function checkSize(bytes, preset) {
  if (bytes >= preset.maxBytes)
    return warn("size", `File is over ${preset.limit}.`);
  if (preset.minBytes && bytes < preset.minBytes)
    return warn(
      "size",
      `File is under the ${formatBytes(preset.minBytes)} minimum. Try a more detailed photo.`,
    );
  return pass("size", `File size is under ${preset.limit}.`);
}
function checkPixels(width, height, preset) {
  return width >= preset.minWidth && height >= preset.minHeight
    ? pass("pixels", "Enough pixels for this size.")
    : warn(
        "pixels",
        `Small output: aim for ${preset.minWidth} × ${preset.minHeight} px or more. Try less zoom or a larger photo.`,
      );
}
function checkSharpness(sharpness) {
  if (sharpness === null) return null; // Too small to judge.
  return sharpness >= MIN_SHARPNESS
    ? pass("sharpness", "Photo looks sharp.")
    : warn(
        "sharpness",
        "Photo may be blurry. Hold the phone steady and try again.",
      );
}
function checkLight(brightness) {
  if (brightness < MIN_BRIGHTNESS)
    return warn("light", "Photo is dark. Face a window or add light.");
  if (brightness > MAX_BRIGHTNESS)
    return warn("light", "Photo is very bright. Move out of direct light.");
  return pass("light", "Light looks good.");
}
function checkFaces({ faces, faceCheckFailed, crop, source, preset }) {
  if (faceCheckFailed)
    return warn("face", "Face check could not load. Check the face yourself.");
  const whole = faces.filter((face) => insideCrop(face, crop, source)).length;
  if (preset.oneFace) {
    if (whole === 1 && faces.length === 1)
      return pass("face", "One face, fully in the frame.");
    if (!faces.length)
      return warn("face", "No face found. This photo type needs one face.");
    return warn(
      "face",
      `${whole} of ${faces.length} faces are fully in the frame. This photo type needs exactly one person.`,
    );
  }
  if (!faces.length) return null; // Fine: not every photo is of a person.
  return whole === faces.length
    ? pass("face", "Every face we found is in the frame.")
    : warn("face", `${whole} of ${faces.length} faces are fully in the frame.`);
}
export function checkPhoto({ bytes, width, height, stats, preset, ...rest }) {
  return [
    checkSize(bytes, preset),
    checkPixels(width, height, preset),
    checkSharpness(stats.sharpness),
    checkLight(stats.brightness),
    checkFaces({ ...rest, preset }),
  ].filter(Boolean);
}
export function checkSummary(checks) {
  const passed = checks.filter((check) => check.status === "pass").length;
  return passed === checks.length
    ? `All ${checks.length} checks passed`
    : `${passed} of ${checks.length} checks passed`;
}
