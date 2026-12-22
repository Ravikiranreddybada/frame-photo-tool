import "../styles.css";
import { downloadName, formatBytes } from "./download.js";
const $ = (id) => document.getElementById(id);
let worker = null,
  previewURL = null,
  sequence = 0,
  timeout = null;
function stop() {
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
  $("error").textContent = message;
  $("error").hidden = false;
  $("status").textContent =
    "Your photo hasn’t been changed. You can try another file.";
}
function processFile(file) {
  stop();
  clearResult();
  $("error").hidden = true;
  if (!file) return;
  if (!window.Worker || !window.OffscreenCanvas || !window.createImageBitmap) {
    fail(
      "Please use a recent version of Chrome, Firefox, Edge, or Safari to process photos.",
    );
    return;
  }
  const request = sequence;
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
      const { blob, width, height } = data.result;
      stop();
      previewURL = URL.createObjectURL(blob);
      $("preview").src = previewURL;
      $("preview").hidden = false;
      $("placeholder").hidden = true;
      $("preview-hint").hidden = true;
      $("result").hidden = false;
      $("result-size").textContent = `${formatBytes(blob.size)} · JPEG`;
      $("result-dimensions").textContent = `${width} × ${height} px`;
      $("download").href = previewURL;
      $("download").download = downloadName(file.name);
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
  worker.postMessage(file);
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
    clearResult();
    fail("Please choose one photo at a time.");
    return;
  }
  processFile(files[0]);
});
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => e.preventDefault());
$("cancel").addEventListener("click", () => {
  stop();
  $("status").textContent =
    "Processing canceled. Choose a photo whenever you’re ready.";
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
