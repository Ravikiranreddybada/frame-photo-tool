# Edge cases

| Case | Behavior | Verification |
|---|---|---|
| Real HEIC, octet-stream MIME | Sniff container and locally decode primary image | Cross-browser real fixture |
| JPEG orientation 1–8 | Native normalize once before crop | Output pixels against Sharp reference |
| Sideways 10 MB iPhone HEIC | libheif container transform; same compression pipeline | Physical-device checklist still required |
| Renamed text, SVG, GIF, AVIF, RAW | Clear unsupported message | Invalid-input E2E, signature unit tests |
| Empty or corrupt JPEG | Error; preserve the last successful result if one exists | E2E |
| Over 30 MB | Reject before reading full content | E2E |
| Declared oversized dimensions | Reject before raster decode | Header unit tests |
| Large noisy photo | Bounded quality search/downscale | Real JPEG output byte/dimension E2E |
| Small image | Never upscale; exact 2:3; reject below 2 × 3 | Crop unit tests |
| Transparent PNG | White JPEG background | Download pixel assertions |
| Animated PNG/WebP | Explicit rejection | Signature/chunk validation |
| CMYK | Browser conversion; UI warns colors may differ | Manual reference-color check |
| Already small | Encode once at .92; skip search | Unit test |
| New upload during processing | Terminate old worker; only latest result | E2E |
| Cancel | Terminate work, clear busy state | E2E |
| Unsupported browser APIs | Clear upgrade message | E2E |
| Repeated downloads | URL retained while preview visible | UI lifecycle; E2E reset |
| Person at the edge of a landscape photo | Smart crop frames the face | Real-face E2E, both sides |
| Group wider than the crop | Keep the largest face, report “1 of 2 faces” | Unit test |
| Close-up and small faces | Two detection scales, merged | Real-face E2E |
| Face model cannot load | Photo still finishes; the note and check say so | E2E |
| No clear subject | Stay centered | E2E |
| Preset change after editing | New shape, faces checked again, typed filename kept | E2E for shape and limits |
| Multiple-file drop | Clear one-photo message | E2E |
