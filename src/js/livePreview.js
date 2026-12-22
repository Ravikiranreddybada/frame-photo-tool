import { cropGeometry, rotateSource } from "./cropper.js";
// Draws edits on a small copy at once. The worker makes the real photo on release.
export function createLivePreview(canvas, image) {
  let source = null,
    version = 0;
  const hide = () => {
    canvas.hidden = true;
  };
  const clear = () => {
    version++;
    source = null;
    hide();
  };
  async function load(blob, rotation) {
    source = null;
    const current = ++version;
    const bitmap = await createImageBitmap(blob);
    if (current === version) source = rotateSource(bitmap, rotation);
  }
  function draw(edits, full, preset) {
    if (!source) return;
    const g = cropGeometry(full.width, full.height, preset, edits);
    const scale = source.width / full.width;
    const width = image.clientWidth,
      height = image.clientHeight;
    canvas.width = Math.round(width * devicePixelRatio);
    canvas.height = Math.round(height * devicePixelRatio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(
      source,
      g.x * scale,
      g.y * scale,
      g.cropWidth * scale,
      g.cropHeight * scale,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    canvas.hidden = false;
  }
  return { load, draw, hide, clear };
}
