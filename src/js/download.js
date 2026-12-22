export function downloadName(name) {
  return `${
    name
      .replace(/\.[^.]+$/, "")
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
      .slice(0, 100) || "photo"
  }-4x6.jpg`;
}
export function formatBytes(bytes) {
  return bytes < 1_000_000
    ? `${(bytes / 1000).toFixed(1)} KB`
    : `${(bytes / 1_000_000).toFixed(2)} MB`;
}
