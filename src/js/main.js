import "../styles.css";
import { cropGeometry } from "./cropper.js";
import { downloadName, formatBytes } from "./download.js";
const $ = (id) => document.getElementById(id);
let worker = null,
  previewURL = null,
  sequence = 0,
  timeout = null;
let currentFile = null,
  originalURL = null,
  geometry = null,
  busy = false;
const defaults = () => ({ x: 0.5, y: 0.5, zoom: 1, rotation: 0 });
let edits = defaults();
function syncControls() {
  $("crop-x").value = edits.x * 100;
  $("crop-y").value = edits.y * 100;
  $("crop-zoom").value = edits.zoom;
  $("zoom-value").textContent = `${edits.zoom.toFixed(1)}×`;
  if (geometry) {
    const g = cropGeometry(geometry.width, geometry.height, 3999, edits);
    $("crop-x").disabled = geometry.width - g.cropWidth < 1;
    $("crop-y").disabled = geometry.height - g.cropHeight < 1;
  }
}
function showCrop() {
  $("preview").src = previewURL;
  $("preview").alt = "Your photo, cropped to a 4:6 portrait";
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
function stop() {
  busy = false;
  sequence++;
  worker?.terminate();
  worker = null;
  clearTimeout(timeout);
  $("cancel").hidden = true;
  $("drop-zone").removeAttribute("aria-busy");
}
function clearResult() {
  if (previewURL) URL.revokeObjectURL(previewURL);
  previewURL = null;
  if (originalURL) URL.revokeObjectURL(originalURL);
  originalURL = null;
  currentFile = null;
  geometry = null;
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
  restoreResult();
  $("error").textContent = message;
  $("error").hidden = false;
  $("status").textContent = previewURL
    ? "Your previous photo is still ready to download. Try another file."
    : "Your photo hasn’t been changed. You can try another file.";
}
function processFile(file, options = defaults(), isEdit = false) {
  stop();
  $("error").hidden = true;
  if (!file) return;
  if (!window.Worker || !window.OffscreenCanvas || !window.createImageBitmap) {
    fail(
      "Please use a recent version of Chrome, Firefox, Edge, or Safari to process photos.",
    );
    return;
  }
  const request = sequence;
  busy = true;
  $("download").removeAttribute("href");
  $("download").setAttribute("aria-disabled", "true");
  $("crop-controls").disabled = true;
  $("preview-label").textContent = "UPDATING PHOTO…";
  if (previewURL) showCrop();
  $("status").textContent = "Checking your photo…";
  $("cancel").hidden = false;
  $("drop-zone").setAttribute("aria-busy", "true");
  try {
    worker = new Worker(new URL("./processor.worker.js", import.meta.url), {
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
      return;
    }
    if (data.result) {
      const { blob, width, height, original, sourceWidth, sourceHeight } =
        data.result;
      stop();
      if (previewURL) URL.revokeObjectURL(previewURL);
      if (originalURL) URL.revokeObjectURL(originalURL);
      originalURL = URL.createObjectURL(original);
      currentFile = file;
      geometry = data.result.geometry;
      edits = { ...options };
      previewURL = URL.createObjectURL(blob);
      restoreResult();
      showCrop();
      $("source-info").textContent =
        `Original: ${file.name} · ${sourceWidth} × ${sourceHeight} px · ${formatBytes(file.size)}`;
      const saving = Math.round((1 - blob.size / file.size) * 100);
      $("size-comparison").textContent =
        saving > 0
          ? `${saving}% smaller than the original.`
          : "JPEG conversion is larger than this original, but still under 2 MB.";
      $("resolution-warning").hidden = width >= 800 && height >= 1200;
      $("resolution-warning").textContent =
        "Small output: fine detail may look soft when printed or enlarged. Try less zoom or a larger original.";
      $("view-result").hidden = false;
      $("preview").src = previewURL;
      $("preview").hidden = false;
      $("placeholder").hidden = true;
      $("preview-hint").hidden = true;
      $("result").hidden = false;
      $("result-size").textContent = `${formatBytes(blob.size)} · JPEG`;
      $("result-dimensions").textContent = `${width} × ${height} px`;
      $("download").href = previewURL;
      if (!isEdit) $("filename").value = downloadName(file.name);
      updateFilename();
      $("preview-label").textContent = "READY TO DOWNLOAD";
      $("status").textContent =
        `Ready. ${file.name} is cropped to 4:6 and under 2 MB.`;
    }
  };
  worker.onerror = (event) => {
    event.preventDefault();
    if (request === sequence)
      fail("Image processing stopped unexpectedly. Try a smaller photo.");
  };
  worker.postMessage({ file, options });
}
$("file-input").addEventListener("change", (event) => {
  const file = event.target.files[0];
  event.target.value = "";
  if (file) processFile(file);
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
  processFile(files[0]);
});
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => e.preventDefault());
$("cancel").addEventListener("click", () => {
  stop();
  restoreResult();
  $("status").textContent = previewURL
    ? "Canceled. Your previous result is ready."
    : "Processing canceled. Choose a photo whenever you’re ready.";
});
$("reset").addEventListener("click", () => {
  stop();
  clearResult();
  $("error").hidden = true;
  $("status").textContent = "Everything happens here. Your photo stays yours.";
  $("file-input").focus();
});
window.addEventListener("pagehide", () => {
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
function apply(next) {
  if (currentFile && !busy) processFile(currentFile, next, true);
}
for (const [id, key, divisor] of [
  ["crop-x", "x", 100],
  ["crop-y", "y", 100],
  ["crop-zoom", "zoom", 1],
]) {
  $(id).addEventListener("change", () =>
    apply({ ...edits, [key]: Number($(id).value) / divisor }),
  );
}
$("crop-zoom").addEventListener("input", () => {
  $("zoom-value").textContent = `${Number($("crop-zoom").value).toFixed(1)}×`;
});
$("rotate").addEventListener("click", () =>
  apply({ ...edits, rotation: (edits.rotation + 90) % 360, x: 0.5, y: 0.5 }),
);
$("reset-edits").addEventListener("click", () => apply(defaults()));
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
  processFile(files[0]);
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
preview.addEventListener("pointerup", (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const g = cropGeometry(geometry.width, geometry.height, 3999, edits);
  const rect = preview.getBoundingClientRect();
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  drag = null;
  if (Math.abs(dx) + Math.abs(dy) < 3) return;
  const clamp = (n) => Math.max(0, Math.min(1, n));
  apply({
    ...edits,
    x: clamp(
      edits.x -
        ((dx / rect.width) * g.cropWidth) /
          Math.max(1, geometry.width - g.cropWidth),
    ),
    y: clamp(
      edits.y -
        ((dy / rect.height) * g.cropHeight) /
          Math.max(1, geometry.height - g.cropHeight),
    ),
  });
});
preview.addEventListener("pointercancel", () => {
  drag = null;
});
preview.addEventListener("keydown", (e) => {
  if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key))
    return;
  e.preventDefault();
  if (busy || $("compare").getAttribute("aria-pressed") === "true") return;
  const key = ["ArrowLeft", "ArrowRight"].includes(e.key) ? "x" : "y";
  const delta = ["ArrowRight", "ArrowDown"].includes(e.key) ? -0.05 : 0.05;
  apply({ ...edits, [key]: Math.max(0, Math.min(1, edits[key] + delta)) });
});
