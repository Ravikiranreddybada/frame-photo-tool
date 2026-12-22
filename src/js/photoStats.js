// Simple measurements on RGBA pixels. Pure, so they can be tested without a browser.
const TILE = 16;
const SHARP_TILE_RANK = 0.95; // Judge the sharpest parts: soft backgrounds are fine.
const CHANNELS = 4;

function luminance(data) {
  const out = new Float32Array(data.length / CHANNELS);
  for (let i = 0; i < out.length; i++) {
    const p = i * CHANNELS;
    out[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  }
  return out;
}
function tileVariance(light, width, left, top) {
  let sum = 0,
    squares = 0,
    count = 0;
  for (let y = top; y < top + TILE; y++)
    for (let x = left; x < left + TILE; x++) {
      const i = y * width + x;
      const edge =
        4 * light[i] -
        light[i - 1] -
        light[i + 1] -
        light[i - width] -
        light[i + width];
      sum += edge;
      squares += edge * edge;
      count++;
    }
  return squares / count - (sum / count) ** 2;
}
export function measurePhoto({ data, width, height }) {
  const light = luminance(data);
  const brightness = light.reduce((sum, v) => sum + v, 0) / light.length;
  const tiles = [];
  for (let y = 1; y + TILE < height; y += TILE)
    for (let x = 1; x + TILE < width; x += TILE)
      tiles.push(tileVariance(light, width, x, y));
  const sorted = [...tiles].sort((a, b) => a - b);
  const sharpness = sorted.length
    ? sorted[Math.floor((sorted.length - 1) * SHARP_TILE_RANK)]
    : null;
  return { brightness, sharpness };
}
