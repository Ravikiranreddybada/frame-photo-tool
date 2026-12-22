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
| Multiple-file drop | Clear one-photo message | E2E |
