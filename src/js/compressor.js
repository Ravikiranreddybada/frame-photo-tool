export const TARGET_BYTES = 1_900_000;
export async function findQuality(encode, target = TARGET_BYTES) {
  let blob = await encode(0.92);
  if (blob.size <= target) return { blob, quality: 0.92 };
  const floor = await encode(0.5);
  if (floor.size > target) return null;
  let best = { blob: floor, quality: 0.5 },
    low = 0.5,
    high = 0.92;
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
export async function compress(canvas) {
  try {
    for (let attempt = 0; attempt < 12; attempt++) {
      const result = await findQuality((q) =>
        canvas.convertToBlob({ type: "image/jpeg", quality: q }),
      );
      if (result) {
        if (result.blob.type !== "image/jpeg" || result.blob.size >= 2_000_000)
          throw new Error("Your browser could not create a JPEG under 2 MB.");
        return { ...result, width: canvas.width, height: canvas.height };
      }
      const units = Math.floor((canvas.height / 3) * 0.8);
      if (units < 1) break;
      const smaller = new OffscreenCanvas(units * 2, units * 3);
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
