import { test } from "node:test";
import assert from "node:assert/strict";
import { cropGeometry } from "../src/js/cropper.js";
import { findQuality } from "../src/js/compressor.js";
import { detectFormat, validateFile } from "../src/js/formatDetector.js";
import { downloadName } from "../src/js/download.js";
test("center crop is bounded, exact 2:3, capped, and never upscaled", () => {
  for (const [w, h] of [
    [600, 400],
    [400, 600],
    [400, 400],
    [9000, 7000],
    [3, 4],
    [2, 3],
    [150, 900],
  ]) {
    const g = cropGeometry(w, h);
    assert.equal(g.width * 3, g.height * 2);
    assert.ok(g.x >= 0 && g.y >= 0);
    assert.ok(g.cropWidth <= w && g.cropHeight <= h);
    assert.ok(g.width <= w && g.height <= h && g.height <= 3999);
    assert.equal(g.x * 2 + g.cropWidth, w);
  }
});
test("rejects impossible dimensions", () => {
  for (const dims of [
    [0, 0],
    [1, 10],
    [3, 2],
    [NaN, 20],
  ])
    assert.throws(() => cropGeometry(...dims));
});
test("quality search takes highest quality immediately when small", async () => {
  let calls = 0;
  const r = await findQuality(async () => {
    calls++;
    return { size: 100 };
  });
  assert.equal(calls, 1);
  assert.equal(r.quality, 0.92);
});
test("quality search finds bounded best quality", async () => {
  let calls = 0;
  const r = await findQuality(async (q) => {
    calls++;
    return { size: q * 3_000_000 };
  });
  assert.ok(r.blob.size <= 1_900_000);
  assert.ok(r.quality > 0.62);
  assert.equal(calls, 9);
});
test("quality floor triggers resize", async () =>
  assert.equal(await findQuality(async () => ({ size: 3_000_000 })), null));
test("sniffs bytes, ignores forged extensions and MIME", async () => {
  assert.equal(detectFormat(new Uint8Array([255, 216, 255])), "jpeg");
  await assert.rejects(
    validateFile(
      new File(["not an image"], "photo.jpg", { type: "image/jpeg" }),
    ),
    /not supported/,
  );
  await assert.rejects(validateFile(new File([], "empty.png")), /empty/);
});
test("HEIC brands and AVIF rejection", () => {
  const b = new Uint8Array(24);
  new DataView(b.buffer).setUint32(0, 24);
  b.set(new TextEncoder().encode("ftypmif1"), 4);
  b.set(new TextEncoder().encode("heic"), 16);
  assert.equal(detectFormat(b), "heic");
  b.set(new TextEncoder().encode("avif"), 20);
  assert.equal(detectFormat(b), null);
});
test("safe download filename", () => {
  assert.equal(downloadName("holiday.2026.png"), "holiday.2026-4x6.jpg");
  assert.equal(downloadName("<a>.heic"), "_a_-4x6.jpg");
});
test("oversized PNG dimensions are rejected before decoding", async () => {
  const b = new Uint8Array(24);
  b.set([137, 80, 78, 71, 13, 10, 26, 10]);
  const v = new DataView(b.buffer);
  v.setUint32(16, 100000);
  v.setUint32(20, 100000);
  await assert.rejects(
    validateFile(new File([b], "bomb.png")),
    /safe image dimensions/,
  );
});
test("animated WebP and PNG are explicitly rejected", async () => {
  const webp = new Uint8Array(30);
  webp.set(new TextEncoder().encode("RIFF"), 0);
  webp.set(new TextEncoder().encode("WEBPVP8X"), 8);
  webp[20] = 2;
  await assert.rejects(
    validateFile(new File([webp], "animation.webp")),
    /Animated WebP/,
  );
  const png = new Uint8Array(32);
  png.set([137, 80, 78, 71, 13, 10, 26, 10]);
  png.set(new TextEncoder().encode("acTL"), 12);
  await assert.rejects(
    validateFile(new File([png], "animation.png")),
    /Animated PNG/,
  );
});
test("crop position and zoom stay within source bounds without upscaling", () => {
  for (const zoom of [1, 1.5, 3]) {
    for (const x of [-1, 0, 0.5, 1, 2]) {
      const g = cropGeometry(1200, 600, undefined, { x, y: 1, zoom });
      assert.ok(g.x >= 0 && g.x + g.cropWidth <= 1200);
      assert.ok(g.y >= 0 && g.y + g.cropHeight <= 600);
      assert.ok(g.width <= g.cropWidth && g.height <= g.cropHeight);
      assert.equal(g.width * 3, g.height * 2);
    }
  }
  assert.equal(cropGeometry(1200, 600, undefined, { x: 0 }).x, 0);
  assert.equal(cropGeometry(1200, 600, undefined, { x: 1 }).x, 800);
});
