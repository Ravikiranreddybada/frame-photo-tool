# ADR 008-presets-check-live-edit: Presets, photo check, live editing

> Update 2026-12-22: presets and the photo check were removed. The assignment does not ask for them. Only live editing remains; the output is always 4:6 under 2 MB.

Status: accepted.

## Presets

One preset object holds shape, pixel range and byte limits. Crop, compression, checks and file name all read it, so a new preset is one entry. The default stays the assignment: 4:6, under 2 MB.

- US visa: square, 600–1200 px, up to 240 KB, from the [State Department digital image requirements](https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/photos/digital-image-requirements.html).
- ID photo 35 × 45 mm: the size listed by, for example, the [Czech Foreign Ministry](https://mzv.gov.cz/jnp/en/information_for_aliens/supporting_documents_overview/photo.html).
- Exam form: 200 × 230 px, 20–50 KB. Common in Indian bank exam guides. No single authority sets it, so the label says “common”.

Limits use decimal bytes, the stricter reading.

## Photo check

File size and pixels are exact checks. Blur, light and faces are hints. Blur is the edge strength of the sharpest areas at 320 px wide, so a soft background does not fail a portrait. On eight crops of real photos and one plain-wall composite, sharp versions scored 275 or more and clearly blurred copies 11 or less; the limit is 60. A check never blocks the download, and it is not an official approval.

## Live editing

The page draws a drag or slider change at once on a small copy. The worker makes the real file on release. It keeps the decoded photo up to 25 megapixels (about 100 MB), so HEIC edits skip decoding. Larger photos are decoded again for each edit, to protect phones with little memory.
