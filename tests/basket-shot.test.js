import { test } from "node:test";
import assert from "node:assert/strict";
import {
  clampPull,
  createWorld,
  launchVelocity,
  perfectShot,
  simulate,
  step,
  throughHoop,
  trajectory,
} from "../src/js/basketShot.js";

// Desktop editor column, phone, and a wide panel.
const layouts = [
  {
    width: 420,
    height: 620,
    start: { x: 70, y: 540 },
    rim: { x: 210, y: 330, half: 62 },
  },
  {
    width: 330,
    height: 600,
    start: { x: 60, y: 520 },
    rim: { x: 165, y: 350, half: 56 },
  },
  {
    width: 700,
    height: 560,
    start: { x: 90, y: 480 },
    rim: { x: 350, y: 280, half: 66 },
  },
];
const world = createWorld(layouts[0]);

test("a tiny pull does not throw the card", () => {
  assert.equal(launchVelocity({ x: 3, y: 4 }, world), null);
});

test("pulling down-left throws up-right", () => {
  const velocity = launchVelocity({ x: -60, y: 80 }, world);
  assert.ok(velocity.vx > 0 && velocity.vy < 0);
});

test("throw power and hand travel are capped", () => {
  const far = launchVelocity({ x: -2000, y: 0 }, world);
  const max = launchVelocity({ x: -world.maxPull, y: 0 }, world);
  assert.equal(far.vx, max.vx);
  assert.equal(far.strength, 1);
  const held = clampPull({ x: 0, y: 900 }, world);
  assert.equal(held.y, world.maxPull);
});

test("aim dots bend down under gravity", () => {
  const dots = trajectory(world.start, { vx: 300, vy: -900 }, world);
  assert.equal(dots.length, 12);
  assert.ok(dots[11].y - dots[10].y > dots[1].y - dots[0].y);
});

test("the perfect shot scores on every screen size", () => {
  for (const layout of layouts) {
    const court = createWorld(layout);
    assert.equal(
      simulate(perfectShot(court), court),
      "scored",
      JSON.stringify(layout),
    );
  }
});

test("a full pull can reach the hoop", () => {
  const perfect = perfectShot(world);
  const best = Math.hypot(perfect.vx, perfect.vy);
  assert.ok(world.power * world.maxPull > best);
});

test("a hand-aimed pull toward the perfect shot scores", () => {
  const perfect = perfectShot(world);
  const pull = { x: -perfect.vx / world.power, y: -perfect.vy / world.power };
  assert.equal(simulate(launchVelocity(pull, world), world), "scored");
});

test("weak and straight-up throws miss", () => {
  assert.equal(simulate({ vx: 120, vy: -200 }, world), "missed");
  assert.equal(simulate({ vx: 0, vy: -1200 }, world), "missed");
});

test("rising up through the rim does not score; falling in does", () => {
  const { rim } = world;
  const rising = { x: rim.x, y: rim.y + 4, vx: 0, vy: -400, time: 0 };
  assert.equal(throughHoop(rising, { ...rising, y: rim.y - 4 }, world), false);
  const falling = { x: rim.x, y: rim.y - 4, vx: 0, vy: 400, time: 0 };
  assert.equal(throughHoop(falling, { ...falling, y: rim.y + 4 }, world), true);
});

test("hitting the rim edge bounces the card away", () => {
  const { rim } = world;
  let ball = { x: rim.x - rim.half - 30, y: rim.y, vx: 600, vy: 0, time: 0 };
  for (let index = 0; index < 30; index++)
    ball = step(ball, 1 / 240, world).ball;
  assert.ok(ball.vx < 0);
});

test("the card bounces off the side walls", () => {
  let ball = { x: world.width - 25, y: 100, vx: 800, vy: 0, time: 0 };
  for (let index = 0; index < 10; index++)
    ball = step(ball, 1 / 240, world).ball;
  assert.ok(ball.vx < 0);
});

test("step never changes the state it was given", () => {
  const ball = Object.freeze({ ...world.start, vx: 100, vy: -100, time: 0 });
  const { ball: next } = step(ball, 1 / 60, world);
  assert.notEqual(next, ball);
  assert.equal(ball.x, world.start.x);
});

test("the card badge shows a short file type", async () => {
  const { fileBadge } = await import("../src/js/shotGame.js");
  assert.equal(fileBadge({ name: "me.jpeg" }), "JPG");
  assert.equal(fileBadge({ name: "IMG_1.HEIC" }), "HEIC");
  assert.equal(fileBadge({ name: "", type: "image/png" }), "PNG");
  assert.equal(fileBadge({ name: "noext" }), "FILE");
});
