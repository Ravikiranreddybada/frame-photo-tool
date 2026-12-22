// Each preset fixes the crop shape, pixel range and byte limit.
// Sizes are decimal bytes, the stricter reading of KB and MB.
const PRESETS = [
  {
    id: "standard",
    label: "4:6 portrait",
    shape: "4 : 6",
    note: "Portrait",
    limit: "2 MB",
    suffix: "4x6",
    ratio: [2, 3],
    maxHeight: 3999,
    minWidth: 800,
    minHeight: 1200,
    maxBytes: 2_000_000,
  },
  {
    id: "id-35x45",
    label: "ID photo, 35 × 45 mm",
    shape: "35 : 45",
    note: "ID photo",
    limit: "2 MB",
    suffix: "35x45",
    ratio: [7, 9],
    maxHeight: 1080,
    minWidth: 413,
    minHeight: 531,
    maxBytes: 2_000_000,
    oneFace: true,
  },
  {
    id: "us-visa",
    label: "US visa upload",
    shape: "1 : 1",
    note: "US visa",
    limit: "240 KB",
    suffix: "us-visa",
    ratio: [1, 1],
    maxHeight: 1200,
    minWidth: 600,
    minHeight: 600,
    maxBytes: 240_000,
    oneFace: true,
  },
  {
    id: "exam-form",
    label: "Exam form (common), 200 × 230 px",
    shape: "20 : 23",
    note: "Exam form",
    limit: "50 KB",
    suffix: "exam",
    ratio: [20, 23],
    maxHeight: 230,
    minWidth: 200,
    minHeight: 230,
    minBytes: 20_000,
    maxBytes: 50_000,
    startQuality: 1, // Small photos need high quality to pass the 20 KB minimum.
    oneFace: true,
  },
];
export const DEFAULT_PRESET = PRESETS[0];
export const presetList = () => PRESETS.map(({ id, label }) => ({ id, label }));
export const getPreset = (id) =>
  PRESETS.find((preset) => preset.id === id) ?? DEFAULT_PRESET;
