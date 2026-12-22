import { validateFile } from "./formatDetector.js";
import { decodeOriented } from "./exifOrientation.js";
import { decodeHeic } from "./heicTranscoder.js";
import { drawCrop } from "./cropper.js";
import { compress } from "./compressor.js";
self.onmessage = async ({ data: { file, options = {} } }) => {
  let bitmap;
  try {
    const format = await validateFile(file);
    self.postMessage({
      stage:
        format === "heic" ? "Opening your HEIC photo…" : "Opening your photo…",
    });
    try {
      bitmap = await (format === "heic"
        ? decodeHeic(file)
        : decodeOriented(file));
    } catch {
      throw new Error(
        "This photo could not be opened. It may be damaged or use an unsupported codec. Try exporting it as JPEG.",
      );
    }
    if (bitmap.width * bitmap.height > 80_000_000)
      throw new Error(
        "This photo exceeds 80 megapixels. Please resize it first.",
      );
    self.postMessage({ stage: "Cropping and finding the best file size…" });
    const sourceWidth = bitmap.width,
      sourceHeight = bitmap.height;
    const thumb = new OffscreenCanvas(
      Math.max(
        1,
        Math.round(
          bitmap.width *
            Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height)),
        ),
      ),
      Math.max(
        1,
        Math.round(
          bitmap.height *
            Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height)),
        ),
      ),
    );
    thumb.getContext("2d").drawImage(bitmap, 0, 0, thumb.width, thumb.height);
    const original = await thumb.convertToBlob({ type: "image/png" });
    let source = bitmap;
    if (options.rotation) {
      const odd = options.rotation % 180 !== 0;
      source = new OffscreenCanvas(
        odd ? bitmap.height : bitmap.width,
        odd ? bitmap.width : bitmap.height,
      );
      const ctx = source.getContext("2d");
      ctx.translate(source.width / 2, source.height / 2);
      ctx.rotate((options.rotation * Math.PI) / 180);
      ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
    }
    const canvas = drawCrop(source, options);
    const geometry = { width: source.width, height: source.height };
    if (source !== bitmap) source.width = source.height = 1;
    bitmap.close();
    bitmap = null;
    const result = await compress(canvas);
    self.postMessage({
      result: { ...result, original, sourceWidth, sourceHeight, geometry },
    });
  } catch (error) {
    self.postMessage({
      error: error.message || "Something went wrong. Please try another photo.",
    });
  } finally {
    bitmap?.close();
  }
};
