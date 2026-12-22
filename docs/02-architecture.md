# Architecture

`main.js` creates one worker per upload and keeps it for that photo's edits. Each replacement terminates the previous worker; a sequence token prevents old messages from replacing current state. Cancel, timeout, errors, and page exit share cleanup. Worker termination also ends its descendant HEIC decoder worker.

Pipeline:

1. `formatDetector.js`: validate size, magic bytes, unsupported animation; do not trust extension or MIME.
2. `imageLimits.js`: inspect JPEG/PNG/WebP dimensions and HEIF spatial-property boxes before raster allocation; reject unreasonable sizes. Decoder output is also checked.
3. `exifOrientation.js` / `heicTranscoder.js`: native oriented decode or dynamically imported HEIC decoder.
4. `subjectDetector.js` / `smartCrop.js`: on a new photo or a rotation, find faces (then a distinct subject) on a small copy and turn them into a crop position. Skipped when the crop cannot move. Failures fall back to center.
5. `cropper.js`: compute a positioned and zoomed crop in the exact preset shape; draw onto a white OffscreenCanvas. The default preset is 2:3 with a maximum height of 3,999 px. `photoStats.js` then measures blur and light.
6. `compressor.js`: at most 12 dimension levels, with at most 9 JPEG encodes per level. First try quality .92; if needed test .50 and seven binary-search steps. If .50 fails, reduce dimensions by 20%, preserving the exact preset ratio. Targets are 95% of the preset limit.
7. Return one JPEG Blob; create one preview/download URL and revoke on replacement/reset/page exit.

The file remains in memory only. There are no photo requests, telemetry, cookies, persistent file storage, or server APIs. Static JavaScript requests still occur: privacy means no photo transmission, not zero network requests. HEIC's locally served decoder loads on demand. Its compiled JavaScript implementation runs in a nested worker and does not require WebAssembly feature detection.

Modern Worker, OffscreenCanvas, and createImageBitmap APIs are required. Unsupported browsers receive a clear message. There is no main-thread fallback that can freeze the UI.

Memory caveat: bounding the output canvas does not bound decoder peak memory. Header checks reject known oversized inputs before decode; malformed files and codec-internal allocations remain browser/library constraints. Real low-memory device testing is a release check.

Edits pass normalized x/y positions, zoom, rotation and preset to the same worker, which keeps the decoded photo up to 25 megapixels. Larger photos are decoded again from the original File. `livePreview.js` draws edits at once on the thumbnail; the worker renders the real file on release. `photoCheck.js` turns the measurements into the pass list. The worker returns a bounded thumbnail for original comparison. Previous successful results survive failed replacement uploads; download is unavailable while rendering an edit. Reset releases both preview URLs and the retained source.
