import { DEFAULT_PRESET } from "./presets.js";
const MAX_ZOOM = 3;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export function cropGeometry(
  width,
  height,
  preset = DEFAULT_PRESET,
  options = {},
) {
  const [ratioWidth, ratioHeight] = preset.ratio;
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width < ratioWidth ||
    height < ratioHeight
  )
    throw new Error(
      `This photo is too small. Use an image at least ${ratioWidth} × ${ratioHeight} pixels.`,
    );
  const zoom = clamp(Number(options.zoom) || 1, 1, MAX_ZOOM);
  const cropWidth = Math.min(width, (height * ratioWidth) / ratioHeight) / zoom;
  const cropHeight = (cropWidth * ratioHeight) / ratioWidth;
  // Whole units of the ratio keep the output shape exact. Never enlarge.
  const units = Math.floor(
    Math.min(
      cropWidth / ratioWidth,
      cropHeight / ratioHeight,
      preset.maxHeight / ratioHeight,
    ) + 1e-9,
  );
  if (units < 1) throw new Error("This photo is too small for this crop.");
  return {
    x: (width - cropWidth) * clamp(options.x ?? 0.5, 0, 1),
    y: (height - cropHeight) * clamp(options.y ?? 0.5, 0, 1),
    cropWidth,
    cropHeight,
    width: units * ratioWidth,
    height: units * ratioHeight,
  };
}
// Movement is a fraction of the visible frame. The photo follows the pointer.
export function dragPosition(edits, source, preset, moveX, moveY) {
  const g = cropGeometry(source.width, source.height, preset, edits);
  const shift = (position, move, cropSize, total) =>
    total - cropSize < 1
      ? position
      : clamp(position - (move * cropSize) / (total - cropSize), 0, 1);
  return {
    ...edits,
    smart: false,
    x: shift(edits.x, moveX, g.cropWidth, source.width),
    y: shift(edits.y, moveY, g.cropHeight, source.height),
  };
}
export function rotateSource(bitmap, rotation = 0) {
  if (!rotation) return bitmap;
  const odd = rotation % 180 !== 0;
  const canvas = new OffscreenCanvas(
    odd ? bitmap.height : bitmap.width,
    odd ? bitmap.width : bitmap.height,
  );
  const ctx = canvas.getContext("2d");
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
  return canvas;
}
export function drawCrop(bitmap, preset = DEFAULT_PRESET, options = {}) {
  const g = cropGeometry(bitmap.width, bitmap.height, preset, options);
  const canvas = new OffscreenCanvas(g.width, g.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser could not create an image canvas.");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, g.width, g.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    bitmap,
    g.x,
    g.y,
    g.cropWidth,
    g.cropHeight,
    0,
    0,
    g.width,
    g.height,
  );
  return canvas;
}
