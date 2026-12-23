import { test, expect } from "@playwright/test";
import sharp from "sharp";
import { readFile } from "node:fs/promises";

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
