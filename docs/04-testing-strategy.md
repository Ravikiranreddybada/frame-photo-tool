# Testing strategy

## Automated coverage

Unit tests use Node's test runner for center geometry, no upscaling, minimum dimensions, quality-search limits, first-encode fast path, format signatures, unknown MIME, empty files, safe download names, dimension guards, and animation rejection.

Playwright exercises the production static build. It downloads and inspects actual JPEG bytes with Sharp rather than accepting a successful UI message as proof. Coverage includes JPEG, transparent PNG, WebP, real HEIC, corruption, forged files, input-size bounds, replacement races, repeated input selection, drag/drop, unsupported APIs, cancellation, layout overflow, keyboard access, and axe accessibility in empty/completed states. Eight EXIF rotation/mirror cases are compared to independent normalized pixel references. A deterministic noisy image exercises compression under the byte ceiling. A separate Chromium test processes a 40 MP photo with 4× CPU throttling and checks animation-frame activity while processing.

The checked-in HEIC fixture is the libheif example, including multiple images; the primary image is selected. It is not a substitute for the specific sideways 10 MB phone image mentioned in the brief.

Smart crop tests use real people photos that ship with the face library, read from `node_modules` and not copied here. They check both sides of the frame, close-ups, groups, manual rotation, and a blocked model file. Feature tests download each preset and check its exact shape and byte limits, compare a sharp and a blurred portrait, read pixels during a drag, and confirm that a HEIC edit does not decode again. Tests of crop geometry switch to the center crop first, so smart placement cannot hide an error.

## Running and interpreting results

Run `npm run build` then `npm run test:e2e`. Chromium, Firefox, WebKit, and an iPhone WebKit viewport are configured. The CPU-throttle test is intentionally Chromium-only. Reports go to `playwright-report/`, failure traces to `test-results/`.

Physical iPhone/Android verification, screen-reader testing, long-session memory profiling, and print-color comparisons are pending. See the manual checklist. WebKit automation is not the installed Safari app or an actual iPhone.

Firefox fails to launch on this workstation with “Could not find profile folder” before page creation. Trying a temporary-directory override, a workspace profile, and another installed Firefox build did not resolve it. Do not interpret those failures as either app failures or successful Firefox validation. The default full check keeps Firefox enabled so CI will test it in Linux.

Privacy assertions inspect requests and verify that no photo uploads or third-party requests occur during processing. Worker/decoder static GETs are allowed; these assertions do not promise zero network activity.

Memory assertions are structural bounds, not a proof that any allowed image will fit every phone's available RAM. The input decoder can allocate a full raster before crop/downscale.
