export function cropGeometry(width, height, maxEdge = 3999) {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width < 2 ||
    height < 3
  )
    throw new Error(
      "This photo is too small. Use an image at least 2 × 3 pixels.",
    );
  const cropWidth = Math.min(width, (height * 2) / 3);
  const cropHeight = (cropWidth * 3) / 2;
  const units = Math.floor(
    Math.min(cropWidth / 2, cropHeight / 3, maxEdge / 3),
  );
  if (units < 1)
    throw new Error("This photo is too small for a portrait crop.");
  return {
    x: (width - cropWidth) / 2,
    y: (height - cropHeight) / 2,
    cropWidth,
    cropHeight,
    width: units * 2,
    height: units * 3,
  };
}
export function drawCrop(bitmap) {
  const g = cropGeometry(bitmap.width, bitmap.height);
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
