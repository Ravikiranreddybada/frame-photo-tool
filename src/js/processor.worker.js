import { validateFile } from "./formatDetector.js";
import { decodeOriented } from "./exifOrientation.js";
import { decodeHeic } from "./heicTranscoder.js";
import { drawCrop } from "./cropper.js";
import { compress } from "./compressor.js";
self.onmessage = async ({ data: file }) => {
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
    const canvas = drawCrop(bitmap);
    bitmap.close();
    bitmap = null;
    const result = await compress(canvas);
    self.postMessage({ result });
  } catch (error) {
    self.postMessage({
      error: error.message || "Something went wrong. Please try another photo.",
    });
  } finally {
    bitmap?.close();
  }
};
