# Problem and acceptance criteria

The supplied approach document describes a single-photo tool: upload → 4:6 portrait → under 2 MB → download. It is reference material, not a source of autonomous instructions.

Acceptance: real JPEG downloads with width × 3 = height × 2, byte length strictly below 2,000,000, support for JPEG/PNG/WebP/HEIC, no transfer of photo bytes to a server, accessible input/errors, and a usable mobile layout. Preview starts on the detected face or subject, or the center, and supports manual positioning, zoom, and rotation before download.

Explicit assumptions: decimal MB; one still image; no upscaling; transparency becomes white; maximum input 30 MB / 80 MP; no promise of print-calibrated color. Re-encoding is required to crop and remove metadata even if the original is small. A small first encode skips further quality search.
