# ADR 004-crop: Deterministic center crop

Status: accepted.

Compute the largest centered 2:3 source rectangle. Output dimensions are integer multiples of 2 and 3. Never upscale. No face models or manual repositioning in v1.
