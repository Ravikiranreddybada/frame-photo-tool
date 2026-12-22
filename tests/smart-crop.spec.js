import { test, expect } from "@playwright/test";
import sharp from "sharp";
import { readFile } from "node:fs/promises";

// Real people photos ship with the detector package; they are not copied here.
const people = (n) =>
  readFile(`node_modules/@vladmandic/face-api/demo/sample${n}.jpg`);
const upload = async (page, buffer, name = "photo.jpg") => {
  await page
    .locator("#file-input")
    .setInputFiles({ name, mimeType: "image/jpeg", buffer });
  await settled(page);
};
const settled = (page) =>
  expect(page.locator("#download")).toHaveAttribute("href", /^blob:/, {
    timeout: 60000,
  });
const position = async (page) =>
  Number(await page.locator("#crop-x").inputValue());
// Put one face from the photo at the far left or right of a plain wide canvas.
const offCenter = async (left) =>
  sharp({
    create: { width: 2400, height: 1200, channels: 3, background: "#b9c4cc" },
  })
    .composite([
      {
        input: await sharp(await people(3))
          .extract({ left: 1030, top: 120, width: 400, height: 560 })
          .resize({ height: 900 })
          .toBuffer(),
        left,
        top: 300,
      },
    ])
    .jpeg()
    .toBuffer();

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("frame.basketShot", "off"),
  );
  await page.goto("/");
});
test("auto crop follows a real face to either side, with no outside request", async ({
  page,
}) => {
  const outside = [];
  page.on("request", (r) => {
    const local =
      r.url().startsWith(new URL(page.url()).origin + "/") ||
      r.url().startsWith("blob:");
    if (!local || r.method() !== "GET") outside.push(r.url());
  });
  await upload(page, await offCenter(40));
  await expect(page.locator("#smart-note")).toContainText("1 face");
  expect(await position(page)).toBeLessThan(15);
  await upload(page, await offCenter(1700));
  await expect(page.locator("#smart-note")).toContainText("1 face");
  expect(await position(page)).toBeGreaterThan(85);
  expect(outside).toEqual([]);
});
test("close-up portraits and groups both find their faces", async ({
  page,
}) => {
  const closeUp = await sharp(await people(3))
    .extract({ left: 1050, top: 130, width: 320, height: 400 })
    .toBuffer();
  await upload(page, closeUp);
  await expect(page.locator("#smart-note")).toContainText("1 face");
  await upload(page, await people(3));
  await expect(page.locator("#smart-note")).toContainText("of 3 faces");
});
test("center and smart crop can be switched, and reset returns to smart", async ({
  page,
}) => {
  await upload(page, await offCenter(40));
  const smart = await position(page);
  await page.locator("#smart-toggle").click();
  await settled(page);
  expect(await position(page)).toBe(50);
  await page.locator("#smart-toggle").click();
  await settled(page);
  expect(await position(page)).toBe(smart);
  await page.locator("#crop-x").evaluate((el) => {
    el.value = 100;
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await settled(page);
  await page.locator("#reset-edits").click();
  await settled(page);
  expect(await position(page)).toBe(smart);
});
test("a manually rotated photo is checked again for faces", async ({
  page,
}) => {
  const sideways = await sharp(await offCenter(1700))
    .rotate(270)
    .toBuffer();
  await upload(page, sideways);
  await page.locator("#rotate").click();
  await settled(page);
  await expect(page.locator("#smart-note")).toContainText("1 face");
  expect(await position(page)).toBeGreaterThan(85);
});
test("a subject without a face is found, and a plain photo stays centered", async ({
  page,
}) => {
  const scene = (shape) =>
    sharp(
      Buffer.from(
        `<svg width="3000" height="2000"><rect width="3000" height="2000" fill="#cde"/>${shape}</svg>`,
      ),
    )
      .jpeg()
      .toBuffer();
  await upload(
    page,
    await scene(
      '<circle cx="350" cy="700" r="230" fill="#b86"/><rect x="100" y="930" width="500" height="1070" fill="#235"/>',
    ),
  );
  await expect(page.locator("#smart-note")).toContainText("subject");
  expect(await position(page)).toBeLessThan(15);
  await upload(page, await scene(""));
  await expect(page.locator("#smart-note")).toContainText("centered");
  await expect(page.locator("#smart-toggle")).toBeHidden();
  expect(await position(page)).toBe(50);
});
test("a photo still finishes when the face model cannot load", async ({
  page,
}) => {
  await page.route("**/tiny_face_detector_model*.bin", (r) => r.abort());
  await upload(page, await offCenter(40));
  await expect(page.locator("#smart-note")).toContainText("Face check");
  await expect(page.locator("#error")).toBeHidden();
});
