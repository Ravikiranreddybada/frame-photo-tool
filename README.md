# Frame — Photo crop & compress

**[Open the live app](https://frame-photo-tool.vercel.app)** · [GitHub repository](https://github.com/Ravikiranreddybada/frame-photo-tool)

A complete static photo tool: choose or drop a JPEG, PNG, WebP, or HEIC/HEIF photo, adjust a 4:6 portrait crop, and download a JPEG strictly under **2,000,000 bytes**. Photos are processed locally in a cancellable worker. No accounts, API, uploads, analytics, or external fonts.

## Run

Requires Node.js 22.12+ (developed with Node 26).

```sh
npm ci
npm run dev
```

Open the URL Vite prints. For a production build:

```sh
npm run build
npm run preview
```

## Verify

```sh
npx playwright install chromium firefox webkit
npm run check
```

`npm test` runs unit tests. `npm run test:e2e` runs the production build through Chromium, Firefox, desktop WebKit, and iPhone viewport WebKit. Run `npm run build` first if running E2E on its own. `npx playwright show-report` opens the latest report. `npm run format:check` checks source formatting.

Firefox could not start on this machine (“Could not find profile folder”), including with an explicit profile directory. Its suite remains enabled in CI; local Firefox results are unverified. To run the verified engines locally: `npm run test:e2e -- --project=chromium --project=webkit --project=mobile`.

## Product behavior

- Exact integer 2:3 output dimensions; adjustable crop with drag, touch, arrow keys, and position sliders; no upscaling.
- Maximum output edge 3,999 px, with further resizing if needed.
- JPEG quality starts at 0.92; a bounded binary search stops at 0.50. If that is still too large, dimensions shrink, then quality search restarts.
- Target ≤1.9 MB; final output is checked to be JPEG and strictly under 2 MB.
- Native EXIF orientation is applied exactly once before crop calculation. HEIC container transforms are handled by libheif.
- White background for transparency; source EXIF/GPS metadata is not copied.
- Files over 30 MB or declared dimensions over 80 MP / 40,000 px per side are rejected.
- Animation, GIF, SVG, AVIF, RAW, and batch conversion are out of scope. Multi-image HEIC uses its primary image.
- New uploads, Cancel, and Start over terminate work. A 120-second timeout handles stalled decoders. Download URLs live only while the current preview is displayed and are revoked on replacement/reset/page exit, allowing repeated downloads.

## Editing and usability

Drag the result or use arrow keys and sliders to reposition the crop. Zoom up to 3×, rotate in 90° steps, reset edits, and compare with the original. Changes are rendered on release; downloading is disabled while updating. Each edit decodes the retained original again to avoid accumulating JPEG compression artifacts.

Paste a copied image, customize its download filename, see original dimensions and file-size savings, and get a warning for small output. Invalid replacement files preserve the last successful result. “View your photo” jumps to the result on smaller screens. The original comparison is a downscaled preview, not a full-resolution inspection tool.

## Architecture & tradeoffs

Vanilla JavaScript and CSS, bundled by Vite. Each processing stage has its own module in `src/js/`. A module worker owns decode/crop/compress work; the UI handles state and downloads. The HEIC decoder is a separate, locally served ~3.2 MB chunk and is fetched only for HEIC input. Its current build uses compiled JavaScript/asm.js, not a WASM-only requirement. See [architecture](docs/02-architecture.md) and [decisions](docs/decisions).

Important limits: decoded source pixels still consume memory before the small working canvas exists. Header checks, file/pixel caps, and workers reduce risk but cannot guarantee a low-memory phone will decode every allowed photo. Browser CMYK/color-profile conversion is not print-proof; a notice appears in the UI. HEIF codec variants remain dependent on libheif. Real-device testing is separate from Playwright viewport emulation.

## Deploy

Live production: **https://frame-photo-tool.vercel.app** — deployed through Vercel CLI to the existing Hobby account. The local `.vercel/` link is ignored by Git. Redeploy with:

```sh
vercel deploy --prod --scope badaravikiranreddy-9943s-projects
```

To test the deployed site:

```sh
PLAYWRIGHT_BASE_URL=https://frame-photo-tool.vercel.app npx playwright test tests/app.spec.js --project=chromium --project=mobile
```

`dist/` is also ready for any static HTTPS host. Relative asset paths support subdirectories. The included CI workflow installs dependencies, tests all browser engines, builds, audits dependencies, and uploads reports and the static build. The optional GitHub Pages workflow requires a repository and account plan that support Pages, with “GitHub Actions” selected in Pages settings. Production is hosted on Vercel; GitHub pushes do not automatically redeploy it.

## Verification result

The original release passed 10 unit tests and 31 browser checks locally, and its full GitHub Actions suite passed (including Firefox). The editing update adds geometry and browser regression tests. Firefox cannot launch on this Mac; physical-phone checks remain pending. See [verification record](docs/test-results/verification.md).

## Documentation

- [Problem and acceptance criteria](docs/01-problem-statement.md)
- [Architecture](docs/02-architecture.md)
- [Edge cases](docs/03-edge-cases.md)
- [Testing and limitations](docs/04-testing-strategy.md)
- [Future improvements](docs/05-future-improvements.md)
- [Manual device test plan](tests/manual-test-plan.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)
