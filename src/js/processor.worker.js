import { validateFile } from "./formatDetector.js";
import { decodeOriented } from "./exifOrientation.js";
import { decodeHeic } from "./heicTranscoder.js";
import { drawCrop, rotateSource } from "./cropper.js";
import { compress } from "./compressor.js";
import { getPreset } from "./presets.js";
import { measurePhoto } from "./photoStats.js";
import { positionFor } from "./smartCrop.js";
import { findFocus, pixels } from "./subjectDetector.js";
const MAX_PIXELS = 80_000_000;
// Keep the decoded photo for fast edits, but not when it needs over ~100 MB.
const MAX_KEPT_PIXELS = 25_000_000;
const THUMB_EDGE = 1000;
const STATS_WIDTH = 320; // The blur limit is calibrated at this width.
let kept = null;
const stage = (text) => self.postMessage({ stage: text });

async function decode(file) {
  const format = await validateFile(file);
  stage(format === "heic" ? "Opening your HEIC photo…" : "Opening your photo…");
  let bitmap;
  try {
    bitmap = await (format === "heic"
      ? decodeHeic(file)
      : decodeOriented(file));
  } catch {
    throw new Error(
      "This photo could not be opened. It may be damaged or use an unsupported codec. Try exporting it as JPEG.",
    );
  }
  if (bitmap.width * bitmap.height > MAX_PIXELS) {
    bitmap.close();
    throw new Error(
      "This photo exceeds 80 megapixels. Please resize it first.",
    );
  }
  return bitmap;
}
async function makeThumbnail(bitmap) {
  const scale = Math.min(1, THUMB_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = new OffscreenCanvas(
    Math.max(1, Math.round(bitmap.width * scale)),
    Math.max(1, Math.round(bitmap.height * scale)),
  );
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.convertToBlob({ type: "image/png" });
}
async function openPhoto(photoId, file) {
  if (kept?.photoId === photoId) return kept;
  kept?.bitmap.close();
  kept = null;
  const bitmap = await decode(file);
  return { photoId, bitmap, original: await makeThumbnail(bitmap) };
}
async function render(source, options, preset) {
  let detection = null,
    edits = options;
  if (options.detect) {
    stage("Finding the best crop…");
    detection = await findFocus(source, preset);
    edits = {
      ...options,
      ...positionFor(
        detection.focus,
        source.width,
        source.height,
        preset,
        options.zoom,
      ),
    };
  }
  stage("Cropping and finding the best file size…");
  const canvas = drawCrop(source, preset, edits);
  const stats = measurePhoto(
    pixels(canvas, (STATS_WIDTH * canvas.height) / canvas.width),
  );
  return {
    ...(await compress(canvas, preset)),
    stats,
    detection,
    position: { x: edits.x, y: edits.y },
    geometry: { width: source.width, height: source.height },
  };
}
self.onmessage = async ({ data: { photoId, file, options, presetId } }) => {
  let photo;
  try {
    photo = await openPhoto(photoId, file);
    const { bitmap, original } = photo;
    const source = rotateSource(bitmap, options.rotation);
    const result = await render(source, options, getPreset(presetId));
    if (source !== bitmap) source.width = source.height = 1;
    const sourceSize = {
      sourceWidth: bitmap.width,
      sourceHeight: bitmap.height,
    };
    if (bitmap.width * bitmap.height <= MAX_KEPT_PIXELS) kept = photo;
    else bitmap.close();
    self.postMessage({ result: { ...result, ...sourceSize, original } });
  } catch (error) {
    if (photo && photo !== kept) photo.bitmap.close();
    self.postMessage({
      error: error.message || "Something went wrong. Please try another photo.",
    });
  }
};
