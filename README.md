<div align="center">

# Frame

**Drop in any photo. Get a clean 4:6 portrait under 2 MB, with the person still in it.**

[**Open the live app →**](https://frame-photo-tool.vercel.app)

Your photo never leaves your device.

</div>

![A landscape photo with a person at the left. A center crop cuts the person off. The Frame smart crop keeps them in the middle.](docs/images/smart-crop.png)

A center crop is easy to build, and it cuts people out. Frame finds the face first, then crops.

## What it does

| | |
|---|---|
| **Smart crop** | Finds faces, then the main subject, and frames the crop around them. You can always move it. |
| **Under the limit, always** | Searches for the best JPEG quality that fits. Shrinks the photo only if it must. |
| **iPhone photos** | Reads HEIC in any browser and turns sideways photos upright, once. |
| **Live editing** | Drag, zoom and rotate. The photo moves as you drag. |
| **Photo check** | Checks file size, pixels, blur, light and faces, and says how to fix a problem. |
| **Presets** | 4:6 portrait, 35 × 45 mm ID photo, US visa upload, and a common exam form size. |
| **Private** | No upload, account, or tracking. Location and camera data are removed. |

<details>
<summary><b>See the app</b></summary>

![The Frame page: upload on the left, the finished photo with crop controls and photo check on the right](docs/images/app.png)

</details>

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagrams/pipeline-dark.png">
  <img alt="Choose a photo. A worker on the device checks the file, decodes it upright, finds the smart crop, crops to the preset and compresses. The page checks and saves the result. Live edits go back to the crop step. Bad files stop with an explanation." src="docs/diagrams/pipeline-light.png">
</picture>

The heavy work runs in a Web Worker, so the page stays responsive. The worker keeps the decoded photo, so an edit skips the slow steps.

### How smart crop decides

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagrams/smart-crop-dark.png">
  <img alt="Look for faces. If there are faces, frame them, largest first. If not, look for a subject that clearly beats the center. If there is none, keep the center. The user can move the crop at any time." src="docs/diagrams/smart-crop-light.png">
</picture>

If a group does not fit, Frame keeps the largest face and as many others as it can, and tells you: “framed around 2 of 3 faces”. If the face model cannot load, the photo still finishes. It finds faces; it does not identify anyone.

## The hard case: a 10 MB sideways HEIC

1. **Check the bytes, not the name.** A renamed file cannot pass as a photo.
2. **Read the dimensions before decoding.** A photo over 80 megapixels stops here, before it can fill the memory.
3. **Decode in a worker.** The HEIC decoder loads only when a HEIC arrives.
4. **Rotate exactly once.** The decoder applies the HEIC rotation. Rotating again is the classic bug.
5. **Crop, then compress.** Try quality 0.92, then search down to 0.50. If that is still too large, shrink and search again.

| Generated test photo | First result | Each edit |
|---|---|---|
| 10 MB sideways HEIC, 12 MP | 4–5 s | 0.4–0.5 s |
| 20 MB sideways HEIC, 48 MP | 9–15 s | 8–13 s |

One run each on a developer Mac, in Chromium and WebKit. Phones will be slower. Photos over 25 MP are decoded again for each edit, on purpose: keeping one in memory can crash a small phone.

## Choices and trade-offs

| Choice | Why | Cost |
|---|---|---|
| [Everything on the device](docs/decisions/001-client-side.md) | ID photos are sensitive, and there is no server to run | Limited by the phone's memory |
| [Small face model, two scales](docs/decisions/007-smart-crop.md) | About 0.5 MB, and no third-party requests. A stronger library was rejected because its code contains a logging endpoint | Can miss turned or covered faces |
| [One preset object](docs/decisions/008-presets-check-live-edit.md) | A new photo size is one entry | Sizes must be kept up to date by hand |
| [Vanilla JavaScript](docs/decisions/006-static.md) | One page does not need a framework | Manual page updates |

**Limits to know.** One photo at a time, up to 30 MB. No PDF, AVIF, RAW or animated images. Presets and the photo check are a guide, not an official approval. Tested in emulated iPhone view; tests on a [real phone](tests/manual-test-plan.md) are still open.

## Run it

Needs Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

## Test it

```sh
npx playwright install chromium firefox webkit
npm run check
```

The tests download the real output file and measure its pixels, shape and bytes. They cover all eight photo rotations, real faces, a real HEIC, broken files, each preset's limits, keyboard use and accessibility. See the [latest results](docs/test-results/verification.md).

## Deploy it

`npm run build` makes a static site in `dist/` for any HTTPS host. The live site is on Vercel and is deployed by hand:

```sh
vercel deploy --prod
```

## Read more

[Problem](docs/01-problem-statement.md) · [Architecture](docs/02-architecture.md) · [Edge cases](docs/03-edge-cases.md) · [Testing](docs/04-testing-strategy.md) · [What is next](docs/05-future-improvements.md) · [Decisions](docs/decisions) · [Third-party notices](THIRD_PARTY_NOTICES.md)
