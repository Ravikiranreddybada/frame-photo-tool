import { test, expect } from "@playwright/test";
import sharp from "sharp";
test("40 MP input processes under 4x CPU throttling while UI stays responsive", async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "CDP CPU throttling is Chromium-specific.",
  );
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.addInitScript(() =>
    localStorage.setItem("frame.basketShot", "off"),
  );
  await page.goto("/");
  await page.evaluate(() => {
    window.frameTicks = 0;
    const tick = () => {
      window.frameTicks++;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const buffer = await sharp({
    create: { width: 8000, height: 5000, channels: 3, background: "#976a43" },
  })
    .jpeg()
    .toBuffer();
  const start = Date.now();
  await page.locator("#file-input").setInputFiles({
    name: "40-megapixels.jpg",
    mimeType: "image/jpeg",
    buffer,
  });
  await expect(page.locator("#download")).toBeVisible({ timeout: 60000 });
  expect(await page.evaluate(() => window.frameTicks)).toBeGreaterThan(5);
  await expect(page.locator("#result-dimensions")).toHaveText("2666 × 3999 px");
  console.log(`40 MP / 4x CPU: ${Date.now() - start} ms`);
});
