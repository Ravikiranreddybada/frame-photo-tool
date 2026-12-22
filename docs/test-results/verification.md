# Verification — 22 December 2026

## Smart crop, presets, photo check, live editing

- 28 unit tests and 73 browser checks passed locally in Chromium, desktop WebKit and iPhone viewport WebKit. Two CPU-throttle cases are skipped outside Chromium.
- Local timings, one run each on a developer Mac, with a generated sideways HEIC (10 MB, 12 MP, `irot` rotation): first result 4.1 s Chromium, 4.8 s WebKit. A zoom edit 0.4 s and 0.5 s; before this update an edit took about 3 s.
- Generated 48 MP HEIC (20 MB): first result 9.0 s and 14.5 s, edits 7.7 s and 13.2 s, because photos over 25 MP are not kept in memory.
- Not verified: Firefox locally, physical phones, and this update on the live site.

## Crop editing update

11 unit tests and 26 browser scenarios passed locally across Chromium and iPhone viewport WebKit. New tests inspect crop pixels, zoom/rotation dimensions, reset, keyboard/pointer movement, comparison, renamed downloads, failed-replacement recovery, clipboard paste, and result navigation. Accessibility scans passed with the expanded editor. Build and formatting passed. Physical-device testing is still pending. The original release also passed its full GitHub Actions suite, including Firefox.


## Public deployment verification

Deployed with Vercel CLI to the Hobby account: https://frame-photo-tool.vercel.app.
Unauthenticated HTTP request returned 200. Eight live browser checks passed in 17.3 seconds across Chromium and iPhone viewport WebKit: JPEG crop/download/reset, transparent PNG and WebP, keyboard/accessibility/responsive layout, and real HEIC decoding with the lazy-loaded codec. Downloaded JPEG bytes and exact crop ratio were checked. No photo uploads were observed. These are deployment smoke checks in addition to the local results below.

## Local suite

- Production build: passed.
- Unit tests: 10 passed.
- Formatting check: passed.
- Dependency audit: 0 known vulnerabilities.
- Chromium: 11 passed, including a real HEIC fixture, all eight JPEG EXIF orientations, actual downloaded bytes, compression, accessibility, and a 40 MP input.
- Desktop WebKit: all 10 application scenarios passed across the full run and the keyboard/accessibility retest.
- iPhone viewport WebKit: all 10 application scenarios passed across the full run and keyboard/accessibility retest. This is emulation, not a physical phone.
- Total: 31 distinct browser checks passed across these runs; two CPU-throttling cases are intentionally skipped outside Chromium.
- Keyboard retest: Chromium, WebKit, and mobile all passed; macOS WebKit uses Option-Tab for full control navigation.
- Firefox: blocked before app load by the local browser's “Could not find profile folder” launch failure. Tests remain enabled for CI.
- Physical iPhone and Android checks: pending; see `tests/manual-test-plan.md`.

The 40 MP Chromium test uses DevTools 4× CPU throttling; this affects the main thread and must not be interpreted as a calibrated slowdown of decoder workers or real low-end-phone performance. The source image is synthetic and easy to compress; a separate noisy image tests the encoder's size search. No real-device memory guarantee is implied.

Desktop screenshot: `desktop.png`. Its orange rectangle is an intentionally solid-color generated image used for pixel assertions, not missing product artwork.

The first runs found and resolved helper/result text contrast violations. A parallel rerun also hit host-load timeouts; serial runs completed. The final accessibility rerun passed in all three available configurations with no axe violations. Mobile screenshot: `mobile.png`.
