// The one output shape. Crop, compression and file name all read it.
// Sizes are decimal bytes, the stricter reading of MB.
export const DEFAULT_PRESET = {
  label: "4:6 portrait",
  shape: "4 : 6",
  limit: "2 MB",
  suffix: "4x6",
  ratio: [2, 3],
  maxHeight: 3999,
  maxBytes: 2_000_000,
};
