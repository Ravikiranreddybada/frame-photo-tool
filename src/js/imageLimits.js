const MAX_PIXELS = 80_000_000;
export function assertDimensions(width, height) {
  if (
    !width ||
    !height ||
    width * height > MAX_PIXELS ||
    width > 40000 ||
    height > 40000
  )
    throw new Error(
      "This photo exceeds the safe image dimensions (80 megapixels, 40,000 pixels per side). Please resize it first.",
    );
}
// Read headers before allocating a decoded raster. Decoder checks remain a backstop.
export function checkImageLimits(bytes, format) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (format === "png" && bytes.length >= 24)
    assertDimensions(v.getUint32(16), v.getUint32(20));
  if (format === "jpeg") {
    let p = 2;
    while (p + 4 <= bytes.length) {
      if (bytes[p] !== 255) break;
      while (bytes[p] === 255) p++;
      const marker = bytes[p++];
      if (marker === 0xda || marker === 0xd9) break;
      if (marker === 1 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      const size = v.getUint16(p);
      if (size < 2 || p + size > bytes.length) break;
      if (
        [
          0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd,
          0xce, 0xcf,
        ].includes(marker) &&
        size >= 8
      ) {
        assertDimensions(v.getUint16(p + 5), v.getUint16(p + 3));
        return;
      }
      p += size;
    }
  }
  if (format === "webp" && bytes.length >= 30) {
    const kind = String.fromCharCode(...bytes.slice(12, 16));
    if (kind === "VP8X")
      assertDimensions(
        1 + bytes[24] + (bytes[25] << 8) + (bytes[26] << 16),
        1 + bytes[27] + (bytes[28] << 8) + (bytes[29] << 16),
      );
    if (kind === "VP8 ")
      assertDimensions(
        v.getUint16(26, true) & 0x3fff,
        v.getUint16(28, true) & 0x3fff,
      );
    if (kind === "VP8L" && bytes[20] === 47) {
      const bits = v.getUint32(21, true);
      assertDimensions((bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1);
    }
  }
  if (format === "heic") {
    // ISO BMFF boxes: descend only known containers, never compressed image data.
    function walk(start, end, depth = 0) {
      if (depth > 12) return;
      for (let p = start; p + 8 <= end;) {
        let length = v.getUint32(p);
        const name = String.fromCharCode(...bytes.slice(p + 4, p + 8));
        let header = 8;
        if (length === 1) {
          if (p + 16 > end) return;
          const large = v.getBigUint64(p + 8);
          if (large > BigInt(Number.MAX_SAFE_INTEGER)) return;
          length = Number(large);
          header = 16;
        }
        if (length === 0) length = end - p;
        if (length < header || p + length > end) return;
        if (name === "ispe" && length >= header + 12)
          assertDimensions(
            v.getUint32(p + header + 4),
            v.getUint32(p + header + 8),
          );
        if (["meta", "iprp", "ipco"].includes(name))
          walk(p + header + (name === "meta" ? 4 : 0), p + length, depth + 1);
        p += length;
      }
    }
    walk(0, bytes.length);
  }
}
