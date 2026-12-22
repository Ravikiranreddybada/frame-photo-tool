import { DEFAULT_PRESET } from "./presets.js";
const SAFETY = 0.95; // Aim a little below the limit.
const FIRST_QUALITY = 0.92;
export async function findQuality(
  encode,
  target = DEFAULT_PRESET.maxBytes * SAFETY,
  start = FIRST_QUALITY,
) {
  let blob = await encode(start);
  if (blob.size <= target) return { blob, quality: start };
  const floor = await encode(0.5);
  if (floor.size > target) return null;
  let best = { blob: floor, quality: 0.5 },
    low = 0.5,
    high = start;
  for (let i = 0; i < 7; i++) {
    const quality = (low + high) / 2;
    blob = await encode(quality);
    if (blob.size <= target) {
      best = { blob, quality };
      low = quality;
    } else high = quality;
  }
  return best;
}
export async function compress(canvas, preset = DEFAULT_PRESET) {
  const [ratioWidth, ratioHeight] = preset.ratio;
  try {
    for (let attempt = 0; attempt < 12; attempt++) {
      const result = await findQuality(
        (q) => canvas.convertToBlob({ type: "image/jpeg", quality: q }),
        preset.maxBytes * SAFETY,
        preset.startQuality,
      );
      if (result) {
        if (
          result.blob.type !== "image/jpeg" ||
          result.blob.size >= preset.maxBytes
        )
          throw new Error(
            `Your browser could not create a JPEG under ${preset.limit}.`,
          );
        return { ...result, width: canvas.width, height: canvas.height };
      }
      const units = Math.floor((canvas.height / ratioHeight) * 0.8);
      if (units < 1) break;
      const smaller = new OffscreenCanvas(
        units * ratioWidth,
        units * ratioHeight,
      );
      const ctx = smaller.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(canvas, 0, 0, smaller.width, smaller.height);
      canvas.width = canvas.height = 1;
      canvas = smaller;
    }
    throw new Error("Could not compress this photo. Try a smaller image.");
  } finally {
    canvas.width = canvas.height = 1;
  }
}
