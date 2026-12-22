import "../styles.css";
import { cropGeometry, dragPosition } from "./cropper.js";
import { downloadName, formatBytes } from "./download.js";
import { createShotGame } from "./shotGame.js";
import { createUploadRow } from "./uploadRow.js";
import { createLivePreview } from "./livePreview.js";
import { checkPhoto, checkSummary } from "./photoCheck.js";
import { DEFAULT_PRESET, getPreset, presetList } from "./presets.js";
import { positionFor } from "./smartCrop.js";
import { smartNote } from "./smartNote.js";
const $ = (id) => document.getElementById(id);
let worker = null,
  previewURL = null,
  suggestedName = null,
  sequence = 0,
  timeout = null;
let currentFile = null,
  originalURL = null,
  geometry = null,
  busy = false,
  currentPhotoId = 0,
  detection = null,
  photoId = 0,
  refocusPreset = false,
  preset = DEFAULT_PRESET,
  settledPreset = DEFAULT_PRESET;
const live = createLivePreview($("live-preview"), $("preview"));
// "smart" means the position follows the detected focus until moved by hand.
const defaults = () => ({
  x: 0.5,
  y: 0.5,
  zoom: 1,
  rotation: 0,
  smart: true,
});
let edits = defaults();
function syncControls() {
  $("crop-x").value = edits.x * 100;
  $("crop-y").value = edits.y * 100;
  $("crop-zoom").value = edits.zoom;
  $("zoom-value").textContent = `${edits.zoom.toFixed(1)}×`;
  if (geometry) {
    const g = cropGeometry(geometry.width, geometry.height, preset, edits);
    $("crop-x").disabled = geometry.width - g.cropWidth < 1;
    $("crop-y").disabled = geometry.height - g.cropHeight < 1;
  }
  $("smart-note").textContent = detection ? smartNote(detection, edits) : "";
  $("smart-toggle").hidden = !detection?.focus || !detection.movable;
  $("smart-toggle").textContent = edits.smart
    ? "Use center crop"
    : "Use smart crop";
}
// Reuse the detected focus, so only new pixels need another detection.
function smartPosition(next) {
  return {
    ...next,
    ...positionFor(
      detection?.focus,
      geometry.width,
      geometry.height,
      preset,
      next.zoom,
    ),
  };
}
function syncPreset() {
  $("preset").value = preset.id;
  $("shape-value").textContent = preset.shape;
  $("shape-note").textContent = preset.note;
  $("limit-value").textContent = `< ${preset.limit}`;
  $("frame-shape").textContent = preset.shape.replaceAll(" ", "");
}
function showChecks(checks) {
  $("check-summary").textContent = checkSummary(checks);
  $("check-list").replaceChildren(
    ...checks.map(({ status, text }) => {
      const item = document.createElement("li");
      const label = document.createElement("strong");
      item.className = `check-${status}`;
      label.textContent = status === "pass" ? "Pass" : "Look";
      item.append(label, ` ${text}`);
      return item;
    }),
  );
}
function showCrop() {
  $("preview").src = previewURL;
  $("preview").alt = `Your photo, cropped to ${preset.label}`;
  $("compare").setAttribute("aria-pressed", "false");
  $("compare").textContent = "Show original";
}
function restoreResult() {
  if (previewURL) $("download").href = previewURL;
  $("download").removeAttribute("aria-disabled");
  $("crop-controls").disabled = false;
  syncControls();
  $("preview-label").textContent = previewURL
    ? "READY TO DOWNLOAD"
    : "02 / PREVIEW";
}
// Leaves the worker alive, with its decoded photo, so the next edit is fast.
function settle() {
  busy = false;
  sequence++;
  clearTimeout(timeout);
  $("cancel").hidden = true;
  $("preset").disabled = false;
  if (refocusPreset) $("preset").focus();
  refocusPreset = false;
  $("drop-zone").removeAttribute("aria-busy");
}
function stop() {
  settle();
  worker?.terminate();
  worker = null;
}
function clearResult() {
  live.clear();
  if (previewURL) URL.revokeObjectURL(previewURL);
  previewURL = null;
  if (originalURL) URL.revokeObjectURL(originalURL);
  originalURL = null;
  currentFile = null;
  geometry = null;
  detection = null;
  edits = defaults();
  $("view-result").hidden = true;
  $("preview").removeAttribute("src");
  $("preview").hidden = true;
  $("result").hidden = true;
  $("download").removeAttribute("href");
  $("placeholder").hidden = false;
  $("preview-hint").hidden = false;
  $("preview-label").textContent = "02 / PREVIEW";
}
function fail(message) {
  stop();
  row.failed();
  live.hide();
  if (previewURL) revertPreset();
  restoreResult();
  $("error").textContent = message;
  $("error").hidden = false;
  $("status").textContent = previewURL
    ? "Your previous photo is still ready to download. Try another file."
    : "Your photo hasn’t been changed. You can try another file.";
}
function processFile(
  file,
  options = defaults(),
  isEdit = false,
  detect = !isEdit,
) {
  if (isEdit) settle();
  else stop();
  $("error").hidden = true;
  if (!file) return;
  if (!window.Worker || !window.OffscreenCanvas || !window.createImageBitmap) {
    fail(
      "Please use a recent version of Chrome, Firefox, Edge, or Safari to process photos.",
    );
    return;
  }
  const request = sequence;
  const activePreset = preset;
  const activePhoto = isEdit ? currentPhotoId : ++photoId;
  busy = true;
  $("download").removeAttribute("href");
  $("download").setAttribute("aria-disabled", "true");
  $("crop-controls").disabled = true;
  // A disabled menu loses keyboard focus, so give it back afterwards.
  refocusPreset = document.activeElement === $("preset");
  $("preset").disabled = true;
  $("preview-label").textContent = "UPDATING PHOTO…";
  if (previewURL && $("live-preview").hidden) showCrop();
  $("status").textContent = "Checking your photo…";
  $("cancel").hidden = false;
  $("drop-zone").setAttribute("aria-busy", "true");
  try {
    worker ??= new Worker(new URL("./processor.worker.js", import.meta.url), {
      type: "module",
    });
  } catch {
    fail("Image processing could not start. Refresh the page and try again.");
    return;
  }
  timeout = setTimeout(
    () => fail("This photo took too long to process. Try a smaller JPEG."),
    120_000,
  );
  worker.onmessage = ({ data }) => {
    if (request !== sequence) return;
    if (data.error) {
      fail(data.error);
      return;
    }
    if (data.stage) {
      $("status").textContent = data.stage;
      row.progress(data.stage);
      return;
    }
    if (data.result) {
      const { blob, width, height, original, sourceWidth, sourceHeight } =
        data.result;
      settle();
      row.done();
      if (previewURL) URL.revokeObjectURL(previewURL);
      if (originalURL) URL.revokeObjectURL(originalURL);
      originalURL = URL.createObjectURL(original);
      currentFile = file;
      currentPhotoId = activePhoto;
      settledPreset = activePreset;
      geometry = data.result.geometry;
      edits = { ...options, ...data.result.position };
      if (data.result.detection) detection = data.result.detection;
      showChecks(
        checkPhoto({
          bytes: blob.size,
          width,
          height,
          stats: data.result.stats,
          preset: activePreset,
          faces: detection.faces,
          faceCheckFailed: detection.faceCheckFailed,
          source: geometry,
          crop: cropGeometry(
            geometry.width,
            geometry.height,
            activePreset,
            edits,
          ),
        }),
      );
      previewURL = URL.createObjectURL(blob);
      restoreResult();
      showCrop();
      $("source-info").textContent =
        `Original: ${file.name} · ${sourceWidth} × ${sourceHeight} px · ${formatBytes(file.size)}`;
      const saving = Math.round((1 - blob.size / file.size) * 100);
      $("size-comparison").textContent =
        saving > 0
          ? `${saving}% smaller than the original.`
          : `JPEG conversion is larger than this original, but still under ${activePreset.limit}.`;
      $("view-result").hidden = false;
      $("preview").hidden = false;
      // Swap only when the new photo is ready, so the page does not flash.
      $("preview")
        .decode()
        .catch(() => {})
        .finally(() => {
          if (!busy) live.hide();
        });
      live
        .load(original, edits.rotation)
        .catch((error) => console.warn("Live preview unavailable:", error));
      $("placeholder").hidden = true;
      $("preview-hint").hidden = true;
      $("result").hidden = false;
      $("result-size").textContent = `${formatBytes(blob.size)} · JPEG`;
      $("result-dimensions").textContent = `${width} × ${height} px`;
      $("download").href = previewURL;
      // Suggest a name, but keep one the user typed.
      if (!isEdit || $("filename").value === suggestedName) {
        suggestedName = downloadName(file.name, activePreset.suffix);
        $("filename").value = suggestedName;
      }
      updateFilename();
      $("preview-label").textContent = "READY TO DOWNLOAD";
      $("status").textContent =
        `Ready. ${file.name} is cropped to ${activePreset.shape.replaceAll(" ", "")} and under ${activePreset.limit}.`;
    }
  };
  worker.onerror = (event) => {
    event.preventDefault();
    if (request === sequence)
      fail("Image processing stopped unexpectedly. Try a smaller photo.");
  };
  worker.postMessage({
    photoId: activePhoto,
    file,
    options: { ...options, detect },
    presetId: activePreset.id,
  });
}
const GAME_KEY = "frame.basketShot";
const row = createUploadRow({
  row: $("upload-row"),
  thumb: $("row-thumb"),
  badge: $("row-badge"),
  name: $("row-name"),
  size: $("row-size"),
  state: $("row-state"),
  count: $("upload-count"),
});
const game = createShotGame({
  court: $("shot-court"),
  zone: $("drop-zone"),
  card: $("shot-card"),
  thumb: $("shot-thumb"),
  badge: $("shot-badge"),
  name: $("shot-name"),
  dots: $("shot-dots"),
  rim: $("hoop-rim"),
  net: $("hoop-net"),
  plusOne: $("plus-one"),
  actions: $("shot-actions"),
  help: $("shot-tip"),
  auto: $("auto-shot"),
  skip: $("skip-shot"),
  remove: $("remove-shot"),
  say: (text) => {
    $("shot-tip").textContent = text;
  },
});
$("shot-thumb").addEventListener("error", () => {
  $("shot-thumb").removeAttribute("src");
});
function storedGameMode() {
  try {
    const saved = localStorage.getItem(GAME_KEY);
    if (saved) return saved === "on";
  } catch {
    // Storage can be blocked; fall back to the default below.
  }
  return !matchMedia("(prefers-reduced-motion: reduce)").matches;
}
function syncGameMode() {
  const on = $("game-mode").checked;
  $("shot-court").classList.toggle("game-on", on);
  if (!on && game.waiting) game.skip();
}
$("game-mode").checked = storedGameMode();
syncGameMode();
$("game-mode").addEventListener("change", () => {
  syncGameMode();
  try {
    localStorage.setItem(GAME_KEY, $("game-mode").checked ? "on" : "off");
  } catch {
    // Not saved, but the choice still works for this visit.
  }
});
function openPhoto(file) {
  row.start(file);
  processFile(file);
}
// Every way in goes through here. A drop lands straight in the basket;
// a chosen or pasted photo waits under the hoop for the shot.
async function startFile(file, dropped = false) {
  const playing = $("game-mode").checked;
  if (!playing || busy || dropped) {
    if (playing) game.cancel();
    if (playing && dropped) game.celebrate();
    openPhoto(file);
    return;
  }
  $("error").hidden = true;
  const result = await game.offer(file);
  if (result === "removed") {
    if (!busy)
      $("status").textContent = "Photo removed. Choose another one any time.";
    return;
  }
  openPhoto(file);
}
$("file-input").addEventListener("change", (event) => {
  const file = event.target.files[0];
  event.target.value = "";
  if (file) startFile(file);
});
const zone = $("drop-zone");
for (const type of ["dragenter", "dragover"])
  zone.addEventListener(type, (e) => {
    e.preventDefault();
    zone.classList.add("dragging");
  });
for (const type of ["dragleave", "drop"])
  zone.addEventListener(type, (e) => {
    e.preventDefault();
    zone.classList.remove("dragging");
  });
zone.addEventListener("drop", (e) => {
  const files = e.dataTransfer.files;
  if (files.length !== 1) {
    stop();
    fail("Please choose one photo at a time.");
    return;
  }
  startFile(files[0], true);
});
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => e.preventDefault());
$("cancel").addEventListener("click", () => {
  row.failed();
  stop();
  live.hide();
  if (previewURL) revertPreset();
  restoreResult();
  $("status").textContent = previewURL
    ? "Canceled. Your previous result is ready."
    : "Processing canceled. Choose a photo whenever you’re ready.";
});
$("reset").addEventListener("click", () => {
  game.cancel();
  row.hide();
  stop();
  clearResult();
  $("error").hidden = true;
  $("status").textContent = "Everything happens here. Your photo stays yours.";
  $("file-input").focus();
});
window.addEventListener("pagehide", () => {
  game.cancel();
  stop();
  clearResult();
});

function updateFilename() {
  const name =
    $("filename")
      .value.replace(/\.jpe?g$/i, "")
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
      .trim()
      .slice(0, 100) || "photo";
  $("download").download = `${name}.jpg`;
}
$("filename").addEventListener("input", updateFilename);
$("download").addEventListener("click", (e) => {
  if (busy) e.preventDefault();
});
function apply(next, detect = false) {
  if (currentFile && !busy) processFile(currentFile, next, true, detect);
}
function sliderEdits(id) {
  const value = Number($(id).value);
  if (id === "crop-x") return { ...edits, smart: false, x: value / 100 };
  if (id === "crop-y") return { ...edits, smart: false, y: value / 100 };
  const next = { ...edits, zoom: value };
  return next.smart ? smartPosition(next) : next;
}
for (const id of ["crop-x", "crop-y", "crop-zoom"]) {
  $(id).addEventListener("input", () => {
    if (!geometry || busy) return;
    if ($("compare").getAttribute("aria-pressed") === "true") showCrop();
    live.draw(sliderEdits(id), geometry, preset);
  });
  $(id).addEventListener("change", () => apply(sliderEdits(id)));
}
function revertPreset() {
  preset = settledPreset;
  syncPreset();
}
$("preset").append(
  ...presetList().map(({ id, label }) => new Option(label, id)),
);
syncPreset();
$("preset").addEventListener("change", () => {
  preset = getPreset($("preset").value);
  syncPreset();
  if (!currentFile) return;
  // A new shape can fit a different group of faces, so look again.
  processFile(currentFile, { ...edits, smart: true }, true, true);
});
$("smart-toggle").addEventListener("click", () =>
  apply(
    edits.smart
      ? { ...edits, smart: false, x: 0.5, y: 0.5 }
      : smartPosition({ ...edits, smart: true }),
  ),
);
$("crop-zoom").addEventListener("input", () => {
  $("zoom-value").textContent = `${Number($("crop-zoom").value).toFixed(1)}×`;
});
$("rotate").addEventListener("click", () =>
  // Faces read differently once upright, so check the turned photo again.
  apply({ ...edits, smart: true, rotation: (edits.rotation + 90) % 360 }, true),
);
$("reset-edits").addEventListener("click", () =>
  edits.rotation ? apply(defaults(), true) : apply(smartPosition(defaults())),
);
$("compare").addEventListener("click", () => {
  if ($("compare").getAttribute("aria-pressed") === "true") showCrop();
  else {
    $("preview").src = originalURL;
    $("preview").alt = "Original photo before cropping";
    $("compare").setAttribute("aria-pressed", "true");
    $("compare").textContent = "Show cropped photo";
  }
});
$("view-result").addEventListener("click", () => {
  $("photo-result").scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
    block: "start",
  });
  $("photo-result").focus({ preventScroll: true });
});
window.addEventListener("paste", (e) => {
  if (
    e.target instanceof HTMLInputElement ||
    e.target instanceof HTMLTextAreaElement ||
    e.target.isContentEditable
  )
    return;
  const files = [...(e.clipboardData?.files || [])];
  if (!files.length) return;
  e.preventDefault();
  if (files.length !== 1) {
    fail("Please paste one photo at a time.");
    return;
  }
  startFile(files[0]);
});
let drag = null;
const preview = $("preview");
preview.addEventListener("pointerdown", (e) => {
  if (busy || !geometry || $("compare").getAttribute("aria-pressed") === "true")
    return;
  e.preventDefault();
  preview.focus();
  preview.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
});
function dragged(e) {
  const rect = preview.getBoundingClientRect();
  return dragPosition(
    edits,
    geometry,
    preset,
    (e.clientX - drag.x) / rect.width,
    (e.clientY - drag.y) / rect.height,
  );
}
preview.addEventListener("pointermove", (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const next = dragged(e);
  $("crop-x").value = next.x * 100;
  $("crop-y").value = next.y * 100;
  live.draw(next, geometry, preset);
});
preview.addEventListener("pointerup", (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const moved = Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y);
  const next = dragged(e);
  drag = null;
  if (moved < 3) {
    live.hide();
    syncControls();
    return;
  }
  apply(next);
});
preview.addEventListener("pointercancel", () => {
  drag = null;
  live.hide();
  if (geometry) syncControls();
});
preview.addEventListener("keydown", (e) => {
  if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key))
    return;
  e.preventDefault();
  if (busy || $("compare").getAttribute("aria-pressed") === "true") return;
  const key = ["ArrowLeft", "ArrowRight"].includes(e.key) ? "x" : "y";
  const delta = ["ArrowRight", "ArrowDown"].includes(e.key) ? -0.05 : 0.05;
  apply({
    ...edits,
    smart: false,
    [key]: Math.max(0, Math.min(1, edits[key] + delta)),
  });
});
