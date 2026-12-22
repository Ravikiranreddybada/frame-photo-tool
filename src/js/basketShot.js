// Pure physics for "take the shot": throw the photo card into the hoop.
// Front view, y down, in CSS pixels of the court. The backboard is behind the
// card, so only the two rim ends and the floor and walls push it back.

const GRAVITY_PER_HEIGHT = 2.6;
const RIM_BOUNCE = 0.55;
const WALL_BOUNCE = 0.5;
const MAX_FLIGHT_S = 4;
const MIN_PULL = 14;
const HEADROOM = 1.7;

/**
 * Builds the court from measured layout.
 * @param {{width:number,height:number,start:{x:number,y:number},
 *   rim:{x:number,y:number,half:number}, radius?:number, maxPull?:number}} layout
 */
export function createWorld(layout) {
  const radius = layout.radius ?? 20;
  const maxPull = layout.maxPull ?? 150;
  const floor = layout.floor ?? layout.height;
  const base = { ...layout, radius, maxPull, floor };
  const world = { ...base, gravity: GRAVITY_PER_HEIGHT * layout.height };
  const perfect = perfectShot(world);
  const speed = Math.hypot(perfect.vx, perfect.vy) * HEADROOM;
  return Object.freeze({ ...world, power: speed / maxPull });
}

/**
 * Turns a pull-back (pointer minus where the grab began) into a throw.
 * Pull down-left to throw up-right, like a slingshot.
 * @returns {{vx:number,vy:number,strength:number}|null} null if too small
 */
export function launchVelocity(pull, world) {
  const length = Math.hypot(pull.x, pull.y);
  if (length < MIN_PULL) return null;
  const used = Math.min(length, world.maxPull);
  const scale = (used / length) * world.power;
  return {
    vx: -pull.x * scale,
    vy: -pull.y * scale,
    strength: used / world.maxPull,
  };
}

/** Clamps how far the card follows the hand while aiming. */
export function clampPull(pull, world) {
  const length = Math.hypot(pull.x, pull.y);
  if (length <= world.maxPull) return pull;
  const scale = world.maxPull / length;
  return { x: pull.x * scale, y: pull.y * scale };
}

/** Free-flight preview dots (no collisions) for the aim guide. */
export function trajectory(start, velocity, world, count = 12, spacing = 0.05) {
  return Array.from({ length: count }, (_, index) => {
    const t = (index + 1) * spacing;
    return {
      x: start.x + velocity.vx * t,
      y: start.y + velocity.vy * t + 0.5 * world.gravity * t * t,
    };
  });
}

/** A lob that peaks above the rim and drops in: "Shoot for me" and keyboard. */
export function perfectShot(world, start = world.start) {
  const { rim, gravity } = world;
  const rise = Math.max(70, 0.45 * Math.max(0, start.y - rim.y));
  const apexY = Math.min(start.y, rim.y) - rise;
  const vy = -Math.sqrt(2 * gravity * (start.y - apexY));
  const time = -vy / gravity + Math.sqrt((2 * (rim.y - apexY)) / gravity);
  return { vx: (rim.x - start.x) / time, vy };
}

/** True when the card centre drops down through the inside of the rim. */
export function throughHoop(previous, next, world) {
  const { rim, radius } = world;
  if (!(previous.y < rim.y && next.y >= rim.y && next.vy > 0)) return false;
  const t = (rim.y - previous.y) / (next.y - previous.y);
  const crossX = previous.x + (next.x - previous.x) * t;
  return Math.abs(crossX - rim.x) < rim.half - radius * 0.3;
}

function bounceOffPoint(ball, px, py, radius) {
  const dx = ball.x - px;
  const dy = ball.y - py;
  const distance = Math.hypot(dx, dy);
  if (distance >= radius || distance === 0) return ball;
  const nx = dx / distance;
  const ny = dy / distance;
  const along = ball.vx * nx + ball.vy * ny;
  if (along >= 0) return ball;
  return {
    ...ball,
    x: px + nx * radius,
    y: py + ny * radius,
    vx: (ball.vx - 2 * along * nx) * RIM_BOUNCE,
    vy: (ball.vy - 2 * along * ny) * RIM_BOUNCE,
  };
}

function bounceOffWalls(ball, world) {
  const { radius, width } = world;
  if (ball.x - radius < 0 && ball.vx < 0)
    return { ...ball, x: radius, vx: -ball.vx * WALL_BOUNCE };
  if (ball.x + radius > width && ball.vx > 0)
    return { ...ball, x: width - radius, vx: -ball.vx * WALL_BOUNCE };
  return ball;
}

/**
 * Moves the card one small step. Returns a new state and never mutates.
 * @param {{x:number,y:number,vx:number,vy:number,time:number}} ball
 * @returns {{ball:object, outcome:"flying"|"scored"|"missed"}}
 */
export function step(ball, dt, world) {
  const moved = {
    ...ball,
    x: ball.x + ball.vx * dt,
    y: ball.y + ball.vy * dt + 0.5 * world.gravity * dt * dt,
    vy: ball.vy + world.gravity * dt,
    time: ball.time + dt,
  };
  if (throughHoop(ball, moved, world))
    return { ball: moved, outcome: "scored" };
  const { rim, radius } = world;
  // A rising card passes in front of the hoop; only a falling one hits the rim.
  const walled = bounceOffWalls(moved, world);
  const bounced =
    walled.vy > 0
      ? [rim.x - rim.half, rim.x + rim.half].reduce(
          (current, x) => bounceOffPoint(current, x, rim.y, radius),
          walled,
        )
      : walled;
  const landed = bounced.y + radius >= world.floor && bounced.vy > 0;
  const missed = landed || bounced.time > MAX_FLIGHT_S;
  return { ball: bounced, outcome: missed ? "missed" : "flying" };
}

/** Runs a whole throw to its end. */
export function simulate(velocity, world, dt = 1 / 240) {
  let state = { ...world.start, ...velocity, time: 0 };
  for (let index = 0; index <= MAX_FLIGHT_S / dt + 1; index++) {
    const { ball, outcome } = step(state, dt, world);
    if (outcome !== "flying") return outcome;
    state = ball;
  }
  return "missed";
}
