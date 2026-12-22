// Native decoding applies EXIF rotations and mirrors exactly once, before crop math.
// Do not apply a second EXIF transform to this already oriented bitmap.
export async function decodeOriented(file) {
  return createImageBitmap(file, {
    imageOrientation: "from-image",
    colorSpaceConversion: "default",
  });
}
