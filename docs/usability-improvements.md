# Crop editing and usability update

> History of the first editing update. Edits now move live and reuse the decoded photo: see [ADR 008](decisions/008-presets-check-live-edit.md).

The requested improvement is adjustable framing: drag with a mouse or touch, use arrow keys, or use horizontal/vertical sliders. Edits apply on release and the downloaded JPEG uses the selected source region. A direction with no available crop margin is disabled; zoom creates more room.

Ten additional usability gaps addressed:

1. No control over subject size → 1–3× zoom, without upscaling.
2. No correction for a manually sideways photo → quarter-turn rotation.
3. No way to undo crop experimentation → reset edits without re-uploading.
4. No original comparison → toggle a bounded original preview.
5. Fixed download filename → editable, sanitized JPEG filename.
6. No context for compression → original dimensions/bytes and savings, with honest wording if JPEG grows.
7. Tiny outputs appear ready without guidance → small-resolution warning.
8. Copied images require saving first → clipboard image paste, without intercepting text-field paste.
9. Invalid replacements discard completed work → preserve the last successful result on error/cancel.
10. Result can be below the fold on mobile → keyboard-accessible “View your photo” shortcut with reduced-motion support.

Rendering uses the original file on each edit, not the previous JPEG. This avoids cumulative recompression but means large HEIC edits can take time. Downloads are disabled during processing, and cancellation restores the previous completed result. Original comparison is a thumbnail capped at 1,000 px, not a full-resolution viewer. Physical-device checks remain pending.
