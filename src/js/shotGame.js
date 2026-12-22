// "Take the shot": the chosen photo waits as a card under the hoop. Grab it,
// pull back, aim with the dots, let go. A basket opens the photo.
import {
  clampPull,
  createWorld,
  launchVelocity,
  perfectShot,
  step,
  trajectory,
} from "./basketShot.js";

const SUBSTEP = 1 / 240;
const MAX_FRAME_S = 1 / 30;
const SWISH_MS = 520;
const CELEBRATE_MS = 950;
const RETURN_MS = 360;
const SPIN_PER_SPEED = 0.0035;
const DOT_COLOR = "224, 121, 58";
const LEARNED_KEY = "frame.shotLearned";

function hasLearned() {
  try {
    return localStorage.getItem(LEARNED_KEY) === "yes";
  } catch {
    return false;
  }
}

function markLearned() {
  try {
    localStorage.setItem(LEARNED_KEY, "yes");
  } catch {
    // Not saved: the nudge just shows again next visit.
  }
}

/** Short type label for the card badge, from the file name or MIME type. */
export function fileBadge(file) {
  const fromName = /\.([a-z0-9]{2,5})$/i.exec(file.name || "")?.[1];
  const fromType = /\/([a-z0-9.+-]+)$/i.exec(file.type || "")?.[1];
  const label = (fromName || fromType || "file").toUpperCase();
  return label === "JPEG" ? "JPG" : label.slice(0, 4);
}

/**
 * @param {{court:HTMLElement, zone:HTMLElement, card:HTMLButtonElement,
 *   thumb:HTMLImageElement, badge:HTMLElement, name:HTMLElement,
 *   dots:HTMLCanvasElement, rim:Element, net:Element, plusOne:HTMLElement,
 *   actions:HTMLElement, help:HTMLElement, auto:HTMLButtonElement,
 *   skip:HTMLButtonElement,
 *   say:(text:string)=>void}} ui
 */
export function createShotGame(ui) {
  const ctx = ui.dots.getContext("2d");
  let shot = null; // { file, url, resolve, world, aim, ball, frame, timers }

  // Where the photo sheet rests, from layout boxes, so the teach animation
  // (which only moves it visually) never shifts the aim.
  function restingSheet(court) {
    const sheet = ui.card.querySelector(".card-sheet");
    const box = ui.card.getBoundingClientRect();
    return {
      x: box.left + box.width / 2 - court.left,
      y: box.top + sheet.offsetTop + sheet.offsetHeight / 2 - court.top,
      width: sheet.offsetWidth,
      height: sheet.offsetHeight,
    };
  }

  function measure() {
    const court = ui.court.getBoundingClientRect();
    const rim = ui.rim.getBoundingClientRect();
    const card = restingSheet(court);
    const start = { x: card.x, y: card.y };
    return createWorld({
      width: court.width,
      height: court.height,
      floor: start.y + card.height / 2 + 6,
      start,
      rim: {
        x: rim.left + rim.width / 2 - court.left,
        y: rim.top + rim.height / 2 - court.top,
        half: rim.width * 0.42,
      },
      radius: Math.min(card.width, card.height) * 0.32,
      maxPull: Math.min(160, court.width * 0.38),
    });
  }

  // The held card stays inside the court, so it never slides off the panel.
  function keepInCourt(pull, world) {
    const half = ui.card.querySelector(".card-sheet").offsetWidth / 2 + 4;
    const low = half - world.start.x;
    const high = world.width - half - world.start.x;
    return { x: Math.min(high, Math.max(low, pull.x)), y: pull.y };
  }

  function sizeDots() {
    const { width, height } = ui.court.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    ui.dots.width = Math.round(width * ratio);
    ui.dots.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function clearDots() {
    ctx.clearRect(0, 0, ui.dots.width, ui.dots.height);
  }

  function drawDots(from, velocity, world) {
    clearDots();
    trajectory(from, velocity, world).forEach((point, index, all) => {
      ctx.fillStyle = `rgba(${DOT_COLOR}, ${0.95 - (index / all.length) * 0.75})`;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 4.2 - index * 0.18, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function placeCard(dx, dy, angle = 0, returning = false) {
    ui.card.classList.toggle("returning", returning);
    ui.card.style.transform = `translate(${dx}px, ${dy}px) rotate(${angle}rad)`;
  }

  function later(fn, ms) {
    const id = setTimeout(fn, ms);
    if (shot) shot = { ...shot, timers: [...shot.timers, id] };
  }

  // A faint example arc, so first-time users see where the photo should go.
  function showGhost() {
    if (!shot || shot.ball || shot.aim) return;
    sizeDots();
    const world = measure();
    shot = { ...shot, world };
    drawDots(world.start, perfectShot(world), world);
    ui.dots.classList.add("ghost");
  }

  function hideGhost() {
    ui.dots.classList.remove("ghost");
    clearDots();
  }

  function showWaiting(visible) {
    ui.card.hidden = !visible;
    ui.actions.hidden = !visible;
    ui.help.hidden = !visible;
    ui.court.classList.toggle("has-card", visible);
  }

  function end(result) {
    if (!shot) return;
    const { resolve, url, frame, timers } = shot;
    cancelAnimationFrame(frame);
    timers.forEach(clearTimeout);
    URL.revokeObjectURL(url);
    shot = null;
    hideGhost();
    showWaiting(false);
    ui.card.classList.remove(
      "flying",
      "sinking",
      "grabbed",
      "returning",
      "teach",
    );
    placeCard(0, 0);
    ui.thumb.removeAttribute("src");
    resolve(result);
  }

  /** Orange flash, swinging net, and "+1". Also used for a direct drop. */
  function celebrate() {
    for (const [element, name] of [
      [ui.zone, "scored"],
      [ui.net, "swish"],
      [ui.plusOne, "show"],
    ]) {
      element.classList.remove(name);
      void element.getBoundingClientRect(); // Restart the animation.
      element.classList.add(name);
    }
    setTimeout(() => {
      ui.zone.classList.remove("scored");
      ui.net.classList.remove("swish");
      ui.plusOne.classList.remove("show");
    }, CELEBRATE_MS);
  }

  function scored() {
    markLearned();
    celebrate();
    ui.say(`Swish! +1. Opening ${shot.file.name}…`);
    ui.card.classList.add("sinking");
    later(() => end("scored"), SWISH_MS);
  }

  function missed() {
    ui.say("So close! Pull back and try again.");
    ui.card.classList.remove("flying");
    placeCard(0, 0, 0, true);
    shot = { ...shot, ball: null };
    later(() => {
      ui.card.classList.remove("returning");
      showGhost();
    }, RETURN_MS);
  }

  function frame(last) {
    shot.frame = requestAnimationFrame((now) => {
      if (!shot?.ball) return;
      let left = Math.min(MAX_FRAME_S, (now - last) / 1000);
      let outcome = "flying";
      let { ball } = shot;
      while (left > 0 && outcome === "flying") {
        ({ ball, outcome } = step(ball, SUBSTEP, shot.world));
        left -= SUBSTEP;
      }
      shot = { ...shot, ball };
      const { start } = shot.world;
      placeCard(ball.x - start.x, ball.y - start.y, ball.spin * ball.time);
      if (outcome === "scored") {
        shot = { ...shot, ball: null };
        scored();
      } else if (outcome === "missed") missed();
      else frame(now);
    });
  }

  function shoot(velocity, from = shot.world.start) {
    if (!shot || shot.ball) return;
    hideGhost();
    ui.card.classList.remove("grabbed", "returning", "teach");
    ui.card.classList.add("flying");
    const spin = velocity.vx * SPIN_PER_SPEED;
    shot = {
      ...shot,
      aim: null,
      ball: { ...from, ...velocity, spin, time: 0 },
    };
    frame(performance.now());
  }

  function shootForMe() {
    if (!shot || shot.ball) return;
    shot = { ...shot, world: measure() };
    shoot(perfectShot(shot.world));
  }

  ui.card.addEventListener("pointerdown", (event) => {
    if (!shot || shot.ball || event.button > 0) return;
    event.preventDefault();
    try {
      ui.card.setPointerCapture(event.pointerId);
    } catch {
      // Some synthetic or stale pointers cannot be captured; aim still works.
    }
    hideGhost();
    sizeDots();
    const aim = { id: event.pointerId, x: event.clientX, y: event.clientY };
    shot = { ...shot, world: measure(), aim };
    ui.card.classList.remove("teach");
    ui.card.classList.add("grabbed");
  });
  ui.card.addEventListener("pointermove", (event) => {
    if (shot?.aim?.id !== event.pointerId) return;
    const { world, aim } = shot;
    const raw = { x: event.clientX - aim.x, y: event.clientY - aim.y };
    const pull = keepInCourt(clampPull(raw, world), world);
    const velocity = launchVelocity(pull, world);
    shot = { ...shot, aim: { ...aim, pull, velocity } };
    placeCard(pull.x, pull.y, pull.x * 0.002);
    const from = { x: world.start.x + pull.x, y: world.start.y + pull.y };
    if (velocity) drawDots(from, velocity, world);
    else clearDots();
  });
  function release(event, cancelled) {
    if (shot?.aim?.id !== event.pointerId) return;
    const { velocity, pull } = shot.aim;
    ui.card.classList.remove("grabbed");
    if (!cancelled && velocity) {
      const { start } = shot.world;
      shoot(velocity, { x: start.x + pull.x, y: start.y + pull.y });
      return;
    }
    shot = { ...shot, aim: null };
    clearDots();
    placeCard(0, 0, 0, true);
    later(showGhost, RETURN_MS);
    if (!cancelled) ui.say("Pull the photo back further, then let go.");
  }
  ui.card.addEventListener("pointerup", (event) => release(event, false));
  ui.card.addEventListener("pointercancel", (event) => release(event, true));
  ui.card.addEventListener("click", (event) => {
    // Keyboard presses give detail 0; mouse and touch are handled above.
    if (event.detail === 0) shootForMe();
  });
  ui.card.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && shot?.aim)
      release({ pointerId: shot.aim.id }, true);
  });
  ui.auto.addEventListener("click", shootForMe);
  ui.skip.addEventListener("click", () => end("skipped"));
  window.addEventListener("resize", () => {
    if (shot && !shot.ball && !shot.aim) showGhost();
  });

  /**
   * Shows the file as a card under the hoop and waits for the shot.
   * @returns {Promise<"scored"|"skipped"|"removed">}
   */
  function offer(file) {
    end("removed");
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      shot = {
        file,
        url,
        resolve,
        world: null,
        aim: null,
        ball: null,
        frame: 0,
        timers: [],
      };
      ui.thumb.src = url;
      ui.badge.textContent = fileBadge(file);
      ui.name.textContent = file.name || "Pasted photo";
      ui.card.setAttribute(
        "aria-label",
        `${file.name || "Photo"}. Press Enter to shoot it into the hoop.`,
      );
      showWaiting(true);
      ui.card.classList.toggle("teach", !hasLearned());
      ui.say("Your photo is ready. Shoot it into the hoop to open it.");
      requestAnimationFrame(showGhost);
      ui.card.focus({ preventScroll: true });
      // Bring the card and the space to throw it into view.
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      ui.card.scrollIntoView({
        block: "nearest",
        behavior: calm ? "instant" : "smooth",
      });
    });
  }

  return {
    offer,
    celebrate,
    skip: () => end("skipped"),
    cancel: () => end("removed"),
    get waiting() {
      return Boolean(shot);
    },
  };
}
