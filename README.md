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
| **Take the shot** | Your photo waits as a card under a hoop. Pull it back, aim, let go. A basket opens it. |
| **Smart crop** | Finds faces, then the main subject, and frames the crop around them. You can always move it. |
| **Under the limit, always** | Searches for the best JPEG quality that fits. Shrinks the photo only if it must. |
| **iPhone photos** | Reads HEIC in any browser and turns sideways photos upright, once. |
| **Live editing** | Drag, zoom and rotate. The photo moves as you drag. |
| **Private** | No upload, account, or tracking. Location and camera data are removed. |

<details>
<summary><b>See the app</b></summary>

![The Frame page: upload on the left, the finished photo with crop controls on the right](docs/images/app.png)

</details>

## Take the shot

Uploading a file is usually the dullest step. In Frame you throw the photo into a basket.

<table>
  <tr>
    <td><img src="docs/images/shot/desktop-2-aim.png" alt="The photo card is pulled back under the hoop. Orange dots show the arc it will fly." width="260"></td>
    <td><img src="docs/images/shot/desktop-4-swish.png" alt="The card drops through the net. The drop zone flashes orange and +1 shows beside the backboard." width="260"></td>
    <td><img src="docs/images/shot/desktop-5-uploaded.png" alt="The upload row shows the file name, its size and a green Uploaded check." width="260"></td>
  </tr>
  <tr>
    <td align="center"><b>1. Pull back and aim</b></td>
    <td align="center"><b>2. Swish, +1</b></td>
    <td align="center"><b>3. Uploaded</b></td>
  </tr>
</table>

1. **Choose or paste a photo.** It shows as a card under the hoop, with its picture, file type and name.
2. **Pull the card back and let go.** Pull further for more power. Orange dots show the path before you let go.
3. **Score.** The card drops through the net, the drop zone flashes, and “+1” shows. A miss brings the card back, so you try again.
4. **Upload.** A row shows the file, its size and the progress. It changes to “Uploaded ✓” only after the photo is really cropped and compressed. The **Uploaded** badge counts your photos.

**Help for first-time users.** A “Pull back, let go ↗” hint sits under the file name. A faint arc shows an example shot. Until your first basket, the card makes a small pull-back move. After that, the device remembers and the move stops.

**You never have to play.** **Shoot for me** (or Enter on the card) always scores. **Skip, just open it** opens the photo with no shot. Dropping a file on the drop zone counts as a basket, and it opens at once. Choosing a new photo replaces the waiting card.

**How it is built.** The physics is in [basketShot.js](src/js/basketShot.js): gravity, the rim ends, the walls and the floor. It has no DOM and is fully unit tested. The court is measured from the real page layout, so the same shot works on phones and desktops. A rising card passes in front of the hoop; only a falling card can hit the rim or score. [shotGame.js](src/js/shotGame.js) handles the drag, the dots and the animation. [uploadRow.js](src/js/uploadRow.js) shows the progress row. Animations are cut short for people who set “reduce motion”.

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
| Search for the JPEG quality | The browser's encoder accepts a quality, not a file size. A binary search finds the best quality that fits | Large photos are encoded several times |
| [Vanilla JavaScript](docs/decisions/006-static.md) | One page does not need a framework | Manual page updates |

### Why there is no backend

The job is crop, compress and download. Nothing has to be stored, so a server would add an upload wait, a privacy risk and a running cost.

| | In the browser (this app) | On a server |
|---|---|---|
| **More users** | Each device does its own work. The host only sends static files | Upload traffic and CPU cost grow with every photo |
| **Bigger photos** | Limited by the device. 48 MP needs about 192 MB as raw pixels | Limited by the server, which you can make larger |
| **Privacy** | The photo stays on the device | The photo must be sent and protected |
| **Same result everywhere** | JPEG output can differ a little between browsers | One encoder, one result |
| **Trust** | A user can change the code, so the result is not proof | The server can check every file |

**When I would add one:** to store photos, to trust the result, to process many photos in bulk, or to support weak phones.

**How I would add it:** keep the browser compression, then upload the small file straight to object storage with a signed URL. A queue and workers would check each file and make the final sizes. If a phone cannot process a photo, it would upload the original and a worker would do the job.

**Limits to know.** One photo at a time, up to 30 MB. No PDF, AVIF, RAW or animated images. Tested in emulated iPhone view; tests on a [real phone](tests/manual-test-plan.md) are still open.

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

The tests download the real output file and measure its pixels, shape and bytes. They cover all eight photo rotations, real faces, a real HEIC, broken files, each preset's limits, keyboard use and accessibility. The take-the-shot tests aim and throw with a real mouse drag and a touch swipe, then check the miss, the basket and the upload row. The other tests skip the game: they set `localStorage["frame.basketShot"] = "off"` before the page loads. See the [latest results](docs/test-results/verification.md).

## Deploy it

`npm run build` makes a static site in `dist/` for any HTTPS host. The live site is on Vercel and is deployed by hand:

```sh
vercel deploy --prod
```

## Read more

[Problem](docs/01-problem-statement.md) · [Architecture](docs/02-architecture.md) · [Edge cases](docs/03-edge-cases.md) · [Testing](docs/04-testing-strategy.md) · [What is next](docs/05-future-improvements.md) · [Decisions](docs/decisions) · [Third-party notices](THIRD_PARTY_NOTICES.md)
