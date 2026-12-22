import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import sharp from "sharp";
import { readFile } from "node:fs/promises";
const image = async (format = "jpeg", width = 900, height = 600) =>
  sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 220, g: 90, b: 40, alpha: format === "png" ? 0 : 1 },
    },
  })
    .toFormat(format)
    .toBuffer();
const upload = async (
  page,
  buffer,
  name = "photo.jpg",
  mimeType = "image/jpeg",
) => page.locator("#file-input").setInputFiles({ name, mimeType, buffer });
const ready = async (page) => {
  await expect(page.locator("#download")).toBeVisible({ timeout: 60000 });
  await expect(page.locator("#download")).toHaveAttribute("href", /^blob:/, {
    timeout: 60000,
  });
};
// Geometry tests need a fixed start, so they opt out of the smart position.
async function centerCrop(page) {
  const toggle = page.locator("#smart-toggle");
  if (await toggle.isHidden()) return;
  if ((await toggle.textContent()).includes("Use center")) await toggle.click();
  await ready(page);
  await expect(page.locator("#crop-x")).toHaveValue("50");
}
async function output(page) {
  const event = page.waitForEvent("download");
  await page.locator("#download").click();
  const download = await event;
  return { download, buffer: await readFile(await download.path()) };
}
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("frame.basketShot", "off"),
  );
  await page.goto("/");
});
test("JPEG crop, actual download, no photo network traffic, and reset", async ({
  page,
}) => {
  const uploads = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") uploads.push(r.url());
  });
  await upload(page, await image());
  await ready(page);
  const { download, buffer } = await output(page);
  const meta = await sharp(buffer).metadata();
  expect(meta.width * 3).toBe(meta.height * 2);
  expect(meta.format).toBe("jpeg");
  expect(buffer.length).toBeLessThan(2_000_000);
  expect(download.suggestedFilename()).toBe("photo-4x6.jpg");
  expect(uploads).toEqual([]);
  await page.locator("#reset").click();
  await expect(page.locator("#download")).toBeHidden();
  await expect(page.locator("#file-input")).toBeFocused();
});
test("transparent PNG becomes white JPEG and WebP works", async ({ page }) => {
  await upload(page, await image("png"), "transparent.png", "image/png");
  await ready(page);
  const { buffer } = await output(page);
  const pixel = await sharp(buffer).raw().toBuffer();
  expect([...pixel.subarray(0, 3)]).toEqual([255, 255, 255]);
  await upload(page, await image("webp"), "photo.webp", "image/webp");
  await ready(page);
  await expect(page.locator("#error")).toBeHidden();
});
test("empty, forged, corrupt, GIF and oversized uploads fail clearly", async ({
  page,
}) => {
  for (const [buffer, message] of [
    [Buffer.alloc(0), "empty"],
    [Buffer.from("fake"), "not supported"],
    [Buffer.from([255, 216, 255, 0, 1]), "could not be opened"],
    [Buffer.from("GIF89a"), "not supported"],
    [Buffer.alloc(30_000_001), "over 30 MB"],
  ]) {
    await upload(page, buffer);
    await expect(page.locator("#error")).toContainText(message);
    await expect(page.locator("#download")).toBeHidden();
  }
});
test("new upload supersedes processing and same file can be selected again", async ({
  page,
}) => {
  await upload(page, await image("jpeg", 6000, 4000), "first.jpg");
  await upload(page, await image("jpeg", 200, 300), "second.jpg");
  await ready(page);
  await expect(page.locator("#download")).toHaveAttribute(
    "download",
    "second-4x6.jpg",
  );
  await expect(page.locator("#result-dimensions")).toHaveText("200 × 300 px");
  await upload(page, await image("jpeg", 200, 300), "second.jpg");
  await ready(page);
});
test("all eight EXIF orientations match independently normalized pixels", async ({
  page,
}) => {
  const svg = Buffer.from(
    '<svg width="120" height="180"><rect width="120" height="180" fill="red"/><rect width="60" height="90" fill="blue"/><rect x="60" y="90" width="60" height="90" fill="green"/></svg>',
  );
  for (let orientation = 1; orientation <= 8; orientation++) {
    const input = await sharp(svg)
      .jpeg({ quality: 100 })
      .withMetadata({ orientation })
      .toBuffer();
    await upload(page, input, `orientation-${orientation}.jpg`);
    await ready(page);
    await centerCrop(page);
    const { buffer } = await output(page);
    const actual = await sharp(buffer).resize(4, 6).raw().toBuffer();
    const expected = await sharp(input)
      .autoOrient()
      .resize({ width: 120, height: 180, fit: "cover", position: "centre" })
      .resize(4, 6)
      .removeAlpha()
      .raw()
      .toBuffer();
    // Sample interior colors rather than lossy JPEG boundaries.
    const mean =
      actual.reduce((sum, v, i) => sum + Math.abs(v - expected[i]), 0) /
      actual.length;
    expect(mean, `orientation ${orientation}`).toBeLessThan(28);
    expect((await sharp(buffer).metadata()).orientation).toBeUndefined();
  }
});
test("keyboard access, accessibility, and responsive layout", async ({
  page,
  browserName,
}) => {
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press(
      browserName === "webkit" && process.platform === "darwin"
        ? "Alt+Tab"
        : "Tab",
    );
    if (
      await page
        .locator("#file-input")
        .evaluate((el) => el === document.activeElement)
    )
      break;
  }
  await expect(page.locator("#file-input")).toBeFocused();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await upload(page, await image());
  await ready(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({
    path: `test-results/frame-${test.info().project.name}.png`,
    fullPage: true,
  });
});
test("noisy large image meets hard byte and dimension bounds", async ({
  page,
}) => {
  const pixels = Buffer.alloc(4200 * 4200 * 3);
  let seed = 42;
  for (let i = 0; i < pixels.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    pixels[i] = seed >>> 24;
  }
  const input = await sharp(pixels, {
    raw: { width: 4200, height: 4200, channels: 3 },
  })
    .jpeg({ quality: 98 })
    .toBuffer();
  await upload(page, input);
  await ready(page);
  const { buffer } = await output(page);
  const m = await sharp(buffer).metadata();
  expect(buffer.length).toBeLessThan(2_000_000);
  expect(m.height).toBeLessThanOrEqual(3999);
  expect(m.width * 3).toBe(m.height * 2);
});
test("real HEIC with unknown MIME decodes locally and lazy-loads codec", async ({
  page,
}) => {
  const requests = [];
  page.on("request", (r) => requests.push(r.url()));
  await upload(page, await image());
  await ready(page);
  expect(requests.some((u) => u.includes("heic-to"))).toBe(false);
  await upload(
    page,
    await readFile("tests/fixtures/example.heic"),
    "phone.heic",
    "application/octet-stream",
  );
  await ready(page);
  const { buffer } = await output(page);
  const m = await sharp(buffer).metadata();
  expect(m.format).toBe("jpeg");
  expect(m.width * 3).toBe(m.height * 2);
  expect(buffer.length).toBeLessThan(2_000_000);
  expect(requests.some((u) => u.includes("heic-to"))).toBe(true);
  expect(
    requests.every(
      (u) =>
        u.startsWith(new URL(page.url()).origin + "/") || u.startsWith("blob:"),
    ),
  ).toBe(true);
});
test("drop upload works and multiple-file drop has a useful error", async ({
  page,
}) => {
  const bytes = [...(await image("jpeg", 100, 150))];
  await page.locator("#drop-zone").evaluate((el, bytes) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(
      new File([new Uint8Array(bytes)], "dropped.jpg", { type: "image/jpeg" }),
    );
    el.dispatchEvent(
      new DragEvent("drop", { dataTransfer, bubbles: true, cancelable: true }),
    );
  }, bytes);
  await ready(page);
  await page.locator("#drop-zone").evaluate((el) => {
    const dataTransfer = new DataTransfer();
    for (let i = 0; i < 2; i++)
      dataTransfer.items.add(new File(["a"], `${i}.jpg`));
    el.dispatchEvent(
      new DragEvent("drop", { dataTransfer, bubbles: true, cancelable: true }),
    );
  });
  await expect(page.locator("#error")).toContainText("one photo at a time");
});

test("cancel stops processing and unsupported browser is explained", async ({
  page,
}) => {
  await page.route("**/assets/processor.worker-*.js", (route) => route.abort());
  await page.locator("#file-input").setInputFiles({
    name: "cancel.jpg",
    mimeType: "image/jpeg",
    buffer: await image(),
  });
  // Exercise cancellation synchronously before a queued worker error can render.
  await page.evaluate(() => document.getElementById("cancel").click());
  await expect(page.locator("#download")).toBeHidden();
  await page.unroute("**/assets/processor.worker-*.js");
  await page.evaluate(() => {
    window.OffscreenCanvas = undefined;
  });
  await upload(page, await image());
  await expect(page.locator("#error")).toContainText("recent version");
});

async function slider(page, id, value) {
  await page.locator(id).evaluate((el, value) => {
    el.value = value;
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }, String(value));
  await expect(page.locator("#download")).toHaveAttribute("href", /^blob:/);
}
const stripes = () =>
  sharp(
    Buffer.from(
      '<svg width="1200" height="600"><rect width="400" height="600" fill="red"/><rect x="400" width="400" height="600" fill="green"/><rect x="800" width="400" height="600" fill="blue"/></svg>',
    ),
  )
    .png()
    .toBuffer();
test("crop controls change downloaded pixels, zoom, rotate, and reset", async ({
  page,
}) => {
  await upload(page, await stripes(), "stripes.png", "image/png");
  await ready(page);
  await slider(page, "#crop-x", 0);
  let result = await output(page);
  let pixel = await sharp(result.buffer).resize(1, 1).raw().toBuffer();
  expect(pixel[0]).toBeGreaterThan(240);
  expect(pixel[2]).toBeLessThan(10);
  await slider(page, "#crop-x", 100);
  result = await output(page);
  pixel = await sharp(result.buffer).resize(1, 1).raw().toBuffer();
  expect(pixel[2]).toBeGreaterThan(240);
  await slider(page, "#crop-zoom", 2);
  expect(await sharp((await output(page)).buffer).metadata()).toMatchObject({
    width: 200,
    height: 300,
  });
  await page.locator("#rotate").click();
  await expect(page.locator("#download")).toHaveAttribute("href", /^blob:/);
  await expect(page.locator("#result-dimensions")).toHaveText("300 × 450 px");
  await page.locator("#reset-edits").click();
  await ready(page);
  await centerCrop(page);
  await expect(page.locator("#result-dimensions")).toHaveText("400 × 600 px");
  await expect(page.locator("#crop-x")).toHaveValue("50");
});
test("original comparison, filename, metadata, recovery, paste, and result shortcut", async ({
  page,
}) => {
  await upload(page, await image(), "sample.jpg");
  await ready(page);
  await expect(page.locator("#source-info")).toContainText("900 × 600");
  await expect(page.locator("#size-comparison")).not.toBeEmpty();
  await expect(page.locator("#check-list")).toContainText("Small output");
  const cropped = await page.locator("#preview").getAttribute("src");
  await page.locator("#compare").click();
  await expect(page.locator("#preview")).not.toHaveAttribute("src", cropped);
  await page.locator("#compare").click();
  await expect(page.locator("#preview")).toHaveAttribute("src", cropped);
  await page.locator("#filename").fill("my:photo.jpg");
  expect((await output(page)).download.suggestedFilename()).toBe(
    "my_photo.jpg",
  );
  await upload(page, Buffer.from("bad"));
  await expect(page.locator("#error")).toBeVisible();
  await expect(page.locator("#download")).toHaveAttribute("href", cropped);
  await page.locator("#view-result").click();
  await expect(page.locator("#photo-result")).toBeFocused();
  const bytes = [...(await image("png", 400, 600))];
  await page.evaluate((bytes) => {
    const data = new DataTransfer();
    data.items.add(
      new File([new Uint8Array(bytes)], "pasted.png", { type: "image/png" }),
    );
    // Firefox drops files given to the ClipboardEvent constructor.
    const event = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", { value: data });
    document.body.dispatchEvent(event);
  }, bytes);
  await expect(page.locator("#download")).toHaveAttribute(
    "download",
    "pasted-4x6.jpg",
  );
});
test("pointer and keyboard reposition the crop and output stays bounded", async ({
  page,
}) => {
  await upload(page, await stripes(), "stripes.png", "image/png");
  await ready(page);
  await centerCrop(page);
  const preview = page.locator("#preview");
  await preview.focus();
  await preview.press("ArrowLeft");
  await expect
    .poll(async () => Number(await page.locator("#crop-x").inputValue()))
    .toBe(55);
  await expect(page.locator("#download")).toHaveAttribute("href", /^blob:/);
  const box = await preview.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2);
  await page.mouse.up();
  await expect(page.locator("#download")).toHaveAttribute("href", /^blob:/);
  expect(Number(await page.locator("#crop-x").inputValue())).toBeLessThan(55);
  const { buffer } = await output(page);
  const meta = await sharp(buffer).metadata();
  expect(meta.width * 3).toBe(meta.height * 2);
  expect(buffer.length).toBeLessThan(2_000_000);
});
