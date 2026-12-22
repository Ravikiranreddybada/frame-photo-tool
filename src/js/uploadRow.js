// The file row under the court: name, size, progress, then a green check.
import { formatBytes } from "./download.js";
import { fileBadge } from "./shotGame.js";

/**
 * @param {{row:HTMLElement, thumb:HTMLImageElement, badge:HTMLElement,
 *   name:HTMLElement, size:HTMLElement, state:HTMLElement,
 *   count:HTMLElement}} ui
 */
export function createUploadRow(ui) {
  let active = false;
  let uploaded = 0;
  let url = null;
  // HEIC and other formats the browser cannot show: keep only the badge.
  ui.thumb.addEventListener("error", () => {
    ui.thumb.hidden = true;
  });

  function setState(name, text) {
    ui.row.dataset.state = name;
    ui.state.textContent = text;
  }

  function release() {
    if (url) URL.revokeObjectURL(url);
    url = null;
  }

  return {
    /** A new photo has gone in: show it as uploading. */
    start(file) {
      release();
      url = URL.createObjectURL(file);
      active = true;
      ui.thumb.hidden = false;
      ui.thumb.src = url;
      ui.badge.textContent = fileBadge(file);
      ui.name.textContent = file.name || "Pasted photo";
      ui.size.textContent = formatBytes(file.size);
      setState("working", "Uploading…");
      ui.row.hidden = false;
    },
    progress(text) {
      if (active) setState("working", text);
    },
    done() {
      if (!active) return;
      active = false;
      uploaded += 1;
      ui.count.textContent = String(uploaded);
      setState("done", "Uploaded");
    },
    failed() {
      if (!active) return;
      active = false;
      setState("failed", "Couldn’t open");
    },
    hide() {
      active = false;
      release();
      ui.row.hidden = true;
      ui.thumb.removeAttribute("src");
    },
  };
}
