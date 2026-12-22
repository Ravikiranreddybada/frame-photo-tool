export async function decodeHeic(file) {
  // The decoder is bundled locally and loaded only inside a HEIC worker.
  const { heicTo } = await import("heic-to/next");
  return heicTo({ blob: file, type: "bitmap" });
}
