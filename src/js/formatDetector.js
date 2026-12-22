import { checkImageLimits } from "./imageLimits.js";
export const MAX_FILE_BYTES = 30_000_000;
const ascii = (bytes, start, length) =>
  String.fromCharCode(...bytes.slice(start, start + length));
export function detectFormat(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return "jpeg";
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v))
    return "png";
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP")
    return "webp";
  if (ascii(bytes, 4, 4) === "ftyp") {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const end = Math.min(view.getUint32(0), bytes.length);
    const brands = [ascii(bytes, 8, 4)];
    for (let i = 16; i + 4 <= end; i += 4) brands.push(ascii(bytes, i, 4));
    if (brands.some((b) => ["avif", "avis"].includes(b))) return null;
    if (
      brands.some((b) =>
        ["heic", "heix", "hevc", "hevx", "mif1", "msf1"].includes(b),
      )
    )
      return "heic";
  }
  return null;
}
export async function validateFile(file) {
  if (!file.size) throw new Error("This file is empty. Choose another photo.");
  if (file.size > MAX_FILE_BYTES)
    throw new Error("This photo is over 30 MB. Choose a smaller file.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const format = detectFormat(bytes);
  if (!format)
    throw new Error(
      "Choose a JPEG, PNG, WebP, or HEIC photo. This file format is not supported.",
    );
  if (format === "webp" && ascii(bytes, 12, 4) === "VP8X" && bytes[20] & 2)
    throw new Error("Animated WebP is not supported. Choose a still photo.");
  if (format === "png") {
    const view = new DataView(bytes.buffer);
    let i = 8;
    while (i + 12 <= bytes.length) {
      const length = view.getUint32(i);
      if (ascii(bytes, i + 4, 4) === "acTL")
        throw new Error("Animated PNG is not supported. Choose a still photo.");
      if (ascii(bytes, i + 4, 4) === "IDAT") break;
      i += 12 + length;
    }
  }
  checkImageLimits(bytes, format);
  return format;
}
