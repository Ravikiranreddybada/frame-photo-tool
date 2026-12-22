# ADR 004-crop: Deterministic center crop

Status: accepted.

Compute the largest centered 2:3 source rectangle. Output dimensions are integer multiples of 2 and 3. Never upscale. No face models or manual repositioning in v1.

Updated: user-requested manual x/y positioning, 1–3× zoom, and quarter-turn rotation are now supported. Centering remains the initial default; bounds and no-upscale guarantees apply to every edit. ADR 007 replaces the centered default with a smart crop; the center remains the fallback. Controls apply on release to bound rendering work.
