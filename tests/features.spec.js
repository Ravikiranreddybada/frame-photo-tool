import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import sharp from "sharp";
import { readFile } from "node:fs/promises";

// One real person, cut from a photo that ships with the detector package.
const person = async ({ blur } = {}) => {
  const image = sharp(
    "node_modules/@vladmandic/face-api/demo/sample3.jpg",
  ).extract({ left: 980, top: 60, width: 460, height: 640 });
  const large = await image.resize({ width: 1380 }).jpeg().toBuffer();
  return blur ? sharp(large).blur(blur).toBuffer() : large;
};
const settled = (page) =>
  expect(page.locator("#download")).toHaveAttribute("href", /^blob:/, {
    timeout: 60000,
  });
const upload = async (page, buffer) => {
  await page.locator("#file-input").setInputFiles({
    name: "me.jpg",
    mimeType: "image/jpeg",
    buffer,
  });
  await settled(page);
};
const download = async (page) => {
  const event = page.waitForEvent("download");
  await page.locator("#download").click();
  const file = await event;
  const buffer = await readFile(await file.path());
  return { name: file.suggestedFilename(), buffer };
};
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("frame.basketShot", "off"),
  );
  await page.goto("/");
});
test("each preset downloads its exact shape under its limit", async ({
  page,
}) => {
  await upload(page, await person());
  for (const [id, ratio, limit, name] of [
    ["us-visa", 1, 240_000, "me-us-visa.jpg"],
    ["exam-form", 200 / 230, 50_000, "me-exam.jpg"],
    ["id-35x45", 35 / 45, 2_000_000, "me-35x45.jpg"],
    ["standard", 4 / 6, 2_000_000, "me-4x6.jpg"],
  ]) {
    await page.locator("#preset").selectOption(id);
    await settled(page);
    const file = await download(page);
    const meta = await sharp(file.buffer).metadata();
    expect(meta.width / meta.height, id).toBeCloseTo(ratio, 5);
    expect(file.buffer.length, id).toBeLessThan(limit);
    expect(file.name).toBe(name);
    if (id === "exam-form") {
      expect([meta.width, meta.height]).toEqual([200, 230]);
      expect(file.buffer.length).toBeGreaterThanOrEqual(20_000);
    }
    await expect(page.locator("#check-list")).toContainText(
      id === "standard" ? "Every face" : "One face",
    );
  }
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
test("photo check passes a sharp portrait and explains a blurred one", async ({
  page,
}) => {
  await upload(page, await person());
  await expect(page.locator("#check-list")).toContainText("Photo looks sharp");
  await expect(page.locator("#check-summary")).toHaveText(
    "All 5 checks passed",
  );
  await upload(page, await person({ blur: 14 }));
  await expect(page.locator("#check-list")).toContainText("may be blurry");
});
test("the photo moves while dragging, before release", async ({ page }) => {
  const scene = await sharp(
    Buffer.from(
      '<svg width="1800" height="900"><rect width="600" height="900" fill="red"/><rect x="600" width="600" height="900" fill="green"/><rect x="1200" width="600" height="900" fill="blue"/></svg>',
    ),
  )
    .png()
    .toBuffer();
  await upload(page, scene);
  if (await page.locator("#smart-toggle").isVisible()) {
    await page.locator("#smart-toggle").click();
    await settled(page);
  }
  const preview = page.locator("#preview");
  await preview.scrollIntoViewIfNeeded();
  const before = await preview.getAttribute("src");
  const box = await preview.boundingBox();
  const middle = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(...middle);
  await page.mouse.down();
  await page.mouse.move(middle[0] + box.width * 0.95, middle[1], { steps: 6 });
  await expect(page.locator("#live-preview")).toBeVisible();
  const pixel = await page
    .locator("#live-preview")
    .evaluate((canvas) => [
      ...canvas
        .getContext("2d")
        .getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data,
    ]);
  expect(pixel[0]).toBeGreaterThan(200); // Red moved into view.
  expect(await preview.getAttribute("src")).toBe(before);
  await page.mouse.up();
  await settled(page);
  await expect(page.locator("#live-preview")).toBeHidden();
  const { buffer } = await download(page);
  const [red] = await sharp(buffer).resize(1, 1).raw().toBuffer();
  expect(red).toBeGreaterThan(200); // The file matches what was shown.
});
test("HEIC edits reuse the decoded photo", async ({ page }) => {
  await upload(page, await readFile("tests/fixtures/example.heic"));
  const decodes = [];
  page.on("request", (r) => {
    if (r.url().includes("processor.worker")) decodes.push(r.url());
  });
  await page.evaluate(() => {
    window.stages = [];
    new MutationObserver(() =>
      window.stages.push(document.getElementById("status").textContent),
    ).observe(document.getElementById("status"), { childList: true });
  });
  await page.locator("#rotate").click();
  await settled(page);
  const stages = await page.evaluate(() => window.stages.join("|"));
  expect(stages).toContain("Finding the best crop");
  expect(stages).not.toContain("Opening your HEIC");
  expect(decodes).toEqual([]);
});
test("the preset cannot change while a photo is processing", async ({
  page,
}) => {
  let release;
  const held = new Promise((resolve) => (release = resolve));
  await page.route("**/tiny_face_detector_model*.bin", async (route) => {
    await held;
    await route.continue();
  });
  await page.locator("#file-input").setInputFiles({
    name: "me.jpg",
    mimeType: "image/jpeg",
    buffer: await person(),
  });
  await expect(page.locator("#status")).toContainText("Finding the best crop");
  await expect(page.locator("#preset")).toBeDisabled();
  release();
  await settled(page);
  await expect(page.locator("#preset")).toBeEnabled();
  await page.locator("#preset").focus();
  await page.locator("#preset").selectOption("us-visa");
  await settled(page);
  await expect(page.locator("#preset")).toBeFocused();
});
