// Plain words for what the automatic crop did.
export function smartNote(
  { focus, faceCheckFailed, movable = true },
  { smart },
) {
  const warning = faceCheckFailed ? "Face check could not load. " : "";
  if (!movable && smart)
    return `${warning}This photo already has the right shape.`;
  if (!focus) return `${warning}No clear subject found, so we centered it.`;
  if (!smart) return `${warning}Your own crop. Smart crop is off.`;
  if (focus.kind === "subject")
    return `${warning}Smart crop: framed around the main subject.`;
  if (focus.count < focus.total)
    return `Smart crop: framed around ${focus.count} of ${focus.total} faces.`;
  return `Smart crop: framed around ${focus.count} ${focus.count === 1 ? "face" : "faces"}.`;
}
