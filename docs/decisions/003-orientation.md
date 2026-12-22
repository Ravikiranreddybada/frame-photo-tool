# ADR 003-orientation: Native orientation normalization

Status: accepted.

Use createImageBitmap with imageOrientation: from-image before crop geometry. Do not manually transform already oriented pixels. This deliberately updates the reference document’s proposed manual EXIF parser, preventing double rotation. All eight JPEG cases are tested against independently normalized pixels.
