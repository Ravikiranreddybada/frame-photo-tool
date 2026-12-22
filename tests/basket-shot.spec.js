import { test, expect } from "@playwright/test";
import sharp from "sharp";
import {
  createWorld,
  launchVelocity,
  perfectShot,
} from "../src/js/basketShot.js";

const photo = () =>
  sharp({
    create: { width: 1200, height: 900, channels: 3, background: "#4a7" },
  })
    .jpeg()
    .toBuffer();
const choose = async (page, name = "shot.jpg") =>
  page.locator("#file-input").setInputFiles({
    name,
    mimeType: "image/jpeg",
    buffer: await photo(),
  });
const opened = async (page, count = "1") => {
  await expect(page.locator("#download")).toHaveAttribute("href", /^blob:/, {
    timeout: 60000,
  });
  await expect(page.locator("#upload-row")).toHaveAttribute(
    "data-state",
    "done",
  );
  await expect(page.locator("#row-state")).toHaveText("Uploaded");
  await expect(page.locator("#upload-count")).toHaveText(count);
};

// The same court the page measures, rebuilt here to aim a real drag.
async function court(page) {
  // Wait for the smooth scroll that brings the card into view to finish.
  await expect
    .poll(async () => {
      const first = await page.evaluate(() => scrollY);
      await page.waitForTimeout(120);
      return first === (await page.evaluate(() => scrollY));
    })
    .toBe(true);
  await expect(page.locator("#shot-card")).toBeInViewport();
  const box = (selector) =>
    page.locator(selector).evaluate((el) => {
      const { left, top, width, height } = el.getBoundingClientRect();
      return { left, top, width, height };
    });
  const [area, rim] = await Promise.all([box("#shot-court"), box("#hoop-rim")]);
  const card = await page.locator("#shot-card").evaluate((el) => {
    const sheet = el.querySelector(".card-sheet");
    const b = el.getBoundingClientRect();
    return {
      left: b.left + b.width / 2 - sheet.offsetWidth / 2,
      top: b.top + sheet.offsetTop,
      width: sheet.offsetWidth,
      height: sheet.offsetHeight,
    };
  });
  const start = {
    x: card.left + card.width / 2 - area.left,
    y: card.top + card.height / 2 - area.top,
  };
  const world = createWorld({
    width: area.width,
    height: area.height,
    floor: start.y + card.height / 2 + 6,
    start,
    rim: {
      x: rim.left + rim.width / 2 - area.left,
      y: rim.top + rim.height / 2 - area.top,
      half: rim.width * 0.42,
    },
    radius: Math.min(card.width, card.height) * 0.32,
    maxPull: Math.min(160, area.width * 0.38),
  });
  return {
    world,
    grab: { x: card.left + card.width / 2, y: card.top + card.height / 2 },
  };
}

// The throw starts where the card is held, so solve for that spot.
function aimedPull(world) {
  let pull = { x: 0, y: 0 };
  for (let round = 0; round < 12; round++) {
    const from = { x: world.start.x + pull.x, y: world.start.y + pull.y };
    const aim = perfectShot(world, from);
    pull = { x: -aim.vx / world.power, y: -aim.vy / world.power };
  }
  return pull;
}
async function drag(page, from, pull) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let index = 1; index <= 8; index++)
    await page.mouse.move(
      from.x + (pull.x * index) / 8,
      from.y + (pull.y * index) / 8,
    );
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("frame.basketShot", "on"),
  );
  await page.goto("/");
});

test("a chosen photo waits as a card under the hoop", async ({ page }) => {
  await choose(page, "holiday.jpg");
  await expect(page.locator("#shot-card")).toBeVisible();
  await expect(page.locator("#shot-name")).toHaveText("holiday.jpg");
  await expect(page.locator("#shot-badge")).toHaveText("JPG");
  await expect(page.locator(".hoop-rim")).toBeVisible();
  await expect(page.locator("#result")).toBeHidden();
  await expect(page.locator("#upload-count")).toHaveText("0");
});

test("pulling back and letting go swishes the photo in, +1, then it opens", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "Mouse drag; touch is below.");
  await choose(page);
  const { world, grab } = await court(page);
  const pull = aimedPull(world);
  expect(launchVelocity(pull, world)).not.toBeNull();
  await page.mouse.move(grab.x, grab.y);
  await page.mouse.down();
  await page.mouse.move(grab.x + pull.x / 2, grab.y + pull.y / 2);
  await page.mouse.move(grab.x + pull.x, grab.y + pull.y);
  // The aim dots are drawn while the photo is held back.
  const inked = await page.locator("#shot-dots").evaluate((canvas) =>
    canvas
      .getContext("2d")
      .getImageData(0, 0, canvas.width, canvas.height)
      .data.some((value, index) => index % 4 === 3 && value > 0),
  );
  expect(inked).toBe(true);
  await page.mouse.up();
  await expect(page.locator("#plus-one")).toHaveClass(/show/);
  await expect(page.locator("#drop-zone")).toHaveClass(/scored/);
  await expect(page.locator("#shot-tip")).toContainText("Swish");
  await expect(page.locator("#shot-card")).toBeHidden();
  await opened(page);
});

test("a bad throw misses and the card comes back", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "Mouse drag.");
  await choose(page);
  const { grab } = await court(page);
  await drag(page, grab, { x: 60, y: -40 }); // Throws down-left, away.
  await expect(page.locator("#shot-tip")).toHaveText(/So close/);
  await expect(page.locator("#shot-card")).toBeVisible();
  await expect(page.locator("#result")).toBeHidden();
  await drag(page, grab, { x: -4, y: 3 }); // Too small to throw.
  await expect(page.locator("#shot-tip")).toHaveText(/Pull the photo back/);
});

test("Shoot for me scores and opens the photo", async ({ page }) => {
  await choose(page);
  await page.locator("#auto-shot").click();
  await expect(page.locator("#plus-one")).toHaveClass(/show/);
  await opened(page);
});

test("keyboard: Enter on the card shoots it in", async ({ page }) => {
  await choose(page);
  await expect(page.locator("#shot-card")).toBeFocused();
  await page.keyboard.press("Enter");
  await opened(page);
});

test("Skip opens the photo without a shot", async ({ page }) => {
  await choose(page);
  await page.locator("#skip-shot").click();
  await expect(page.locator("#shot-card")).toBeHidden();
  await opened(page);
});

test("dropping a file lands straight in the basket", async ({ page }) => {
  const bytes = [...(await photo())];
  await page.locator("#drop-zone").evaluate((el, data) => {
    const transfer = new DataTransfer();
    transfer.items.add(
      new File([new Uint8Array(data)], "dropped.jpg", { type: "image/jpeg" }),
    );
    el.dispatchEvent(
      new DragEvent("drop", { dataTransfer: transfer, bubbles: true }),
    );
  }, bytes);
  await expect(page.locator("#plus-one")).toHaveClass(/show/);
  await opened(page);
  await expect(page.locator("#row-name")).toHaveText("dropped.jpg");
});

test("two shots count up, and the counter survives Start over", async ({
  page,
}) => {
  await choose(page, "one.jpg");
  await page.locator("#auto-shot").click();
  await opened(page, "1");
  await choose(page, "two.jpg");
  await page.locator("#auto-shot").click();
  await opened(page, "2");
  await page.locator("#reset").click();
  await expect(page.locator("#upload-row")).toBeHidden();
  await expect(page.locator("#upload-count")).toHaveText("2");
});

test("first-time help: hint, example arc, and a nudge until the first basket", async ({
  page,
}) => {
  await expect(page.locator("#game-mode")).toHaveCount(0);
  await expect(page.locator("#remove-shot")).toHaveCount(0);
  await choose(page);
  await expect(page.locator(".card-hint")).toHaveText(/Pull back, let go/);
  await expect(page.locator("#shot-dots")).toHaveClass(/ghost/);
  await expect(page.locator("#shot-card")).toHaveClass(/teach/);
  await page.locator("#auto-shot").click();
  await opened(page);
  await choose(page, "again.jpg");
  await expect(page.locator("#shot-card")).not.toHaveClass(/teach/);
  await expect(page.locator("#shot-dots")).toHaveClass(/ghost/);
});

test("a newer photo replaces the waiting card", async ({ page }) => {
  await choose(page, "first.jpg");
  await choose(page, "second.jpg");
  await expect(page.locator("#shot-name")).toHaveText("second.jpg");
  await expect(page.locator("#result")).toBeHidden();
  await page.locator("#skip-shot").click();
  await opened(page);
  await expect(page.locator("#row-name")).toHaveText("second.jpg");
});

test("touch: a finger swipe can take the shot", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Touch device only.");
  await choose(page);
  const { world, grab } = await court(page);
  const pull = aimedPull(world);
  const card = page.locator("#shot-card");
  const fire = (type, x, y) =>
    card.dispatchEvent(type, {
      pointerId: 7,
      pointerType: "touch",
      isPrimary: true,
      button: 0,
      clientX: x,
      clientY: y,
    });
  await fire("pointerdown", grab.x, grab.y);
  await fire("pointermove", grab.x + pull.x, grab.y + pull.y);
  await fire("pointerup", grab.x + pull.x, grab.y + pull.y);
  await opened(page);
});
