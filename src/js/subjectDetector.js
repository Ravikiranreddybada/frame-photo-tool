import modelUrl from "@vladmandic/face-api/model/tiny_face_detector_model.bin?url";
import manifest from "@vladmandic/face-api/model/tiny_face_detector_model-weights_manifest.json";
import { cropGeometry } from "./cropper.js";
import {
  canReposition,
  focusFromFaces,
  focusFromScores,
  mergeFaces,
} from "./smartCrop.js";
const FACE_EDGE = 640;
const SUBJECT_EDGE = 256;
// The model misses large faces at a big input and small faces at a small one.
const FACE_INPUT_SIZES = [416, 160];
const FACE_THRESHOLD = 0.5;
const LOAD_TIMEOUT_MS = 10_000;

let faceNet = null; // Kept while this worker lives, so later checks are fast.

export function pixels(source, edge) {
  const scale = Math.min(1, edge / Math.max(source.width, source.height));
  const canvas = new OffscreenCanvas(
    Math.max(1, Math.round(source.width * scale)),
    Math.max(1, Math.round(source.height * scale)),
  );
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}
async function loadFaceNet() {
  const [api, response] = await Promise.all([
    import("@vladmandic/face-api"),
    fetch(modelUrl),
  ]);
  if (!response.ok) throw new Error(`Face model: HTTP ${response.status}`);
  // The library only knows windows and Node, so describe this worker to it.
  api.env.setEnv({
    Canvas: OffscreenCanvas,
    CanvasRenderingContext2D: OffscreenCanvasRenderingContext2D,
    Image: class {},
    ImageData,
    Video: class {},
    createCanvasElement: () => new OffscreenCanvas(1, 1),
    createImageElement: () => null,
    createVideoElement: () => null,
    fetch,
    readFile: null,
  });
  await api.tf.setBackend("cpu");
  await api.tf.ready();
  const net = new api.TinyFaceDetector();
  net.loadFromWeightMap(
    api.tf.io.decodeWeights(
      await response.arrayBuffer(),
      manifest.flatMap((group) => group.weights),
    ),
  );
  return { api, net };
}
function withTimeout(promise, ms) {
  let timer;
  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("Face model timed out")), ms);
  });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}
async function detectFaces(source) {
  faceNet ??= await withTimeout(loadFaceNet(), LOAD_TIMEOUT_MS);
  const { api, net } = faceNet;
  const image = pixels(source, FACE_EDGE);
  const tensor = api.tf.browser.fromPixels(image);
  try {
    const found = [];
    for (const inputSize of FACE_INPUT_SIZES)
      found.push(
        ...(await net.locateFaces(tensor, {
          inputSize,
          scoreThreshold: FACE_THRESHOLD,
        })),
      );
    const faces = found.map(({ box, score }) => ({
      score,
      x: box.x / image.width,
      y: box.y / image.height,
      width: box.width / image.width,
      height: box.height / image.height,
    }));
    return mergeFaces(faces);
  } finally {
    tensor.dispose();
  }
}
async function detectSubject(source, preset) {
  const { default: smartcrop } = await import("smartcrop");
  const image = pixels(source, SUBJECT_EDGE);
  const crop = cropGeometry(image.width, image.height, preset);
  const { crops = [] } = await smartcrop.crop(image, {
    cropWidth: Math.floor(crop.cropWidth),
    cropHeight: Math.floor(crop.cropHeight),
    step: 2,
    debug: true, // Returns every scored crop, not only the winner.
    imageOperations: {
      open: async (input) => input,
      getData: async (input) => input,
    },
  });
  return focusFromScores(crops, image.width, image.height);
}
// Faces first, then the most distinct subject. Never blocks the basic crop.
export async function findFocus(source, preset) {
  const { width, height } = source;
  const movable = canReposition(width, height, preset);
  let faces = [],
    faceCheckFailed = false;
  try {
    faces = await detectFaces(source);
  } catch (error) {
    faceCheckFailed = true;
    console.warn("Face check unavailable:", error);
  }
  try {
    const focus =
      focusFromFaces(faces, width, height, preset) ??
      (movable ? await detectSubject(source, preset) : null);
    return { focus, faces, faceCheckFailed, movable };
  } catch (error) {
    console.warn("Subject check unavailable:", error);
    return { focus: null, faces, faceCheckFailed, movable };
  }
}
