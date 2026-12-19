// A photo is a crop of the rendered stage, not of the surrounding UI.
// The measured bounds are in clip space; Playwright's crop is in CSS pixels.
export function vehicleStillClip(stage, bounds, aspect = 16 / 9) {
  const { x, y, width, height } = stage;
  const { inFrame, minX, maxX, minY, maxY } = bounds;
  if (!inFrame || ![x, y, width, height, minX, maxX, minY, maxY, aspect].every(Number.isFinite) ||
      width <= 0 || height <= 0 || aspect <= 0 || minX >= maxX || minY >= maxY) return null;
  const centreX = width * (2 + minX + maxX) / 4;
  const centreY = height * (2 - minY - maxY) / 4;
  const cropWidth = 2 * Math.min(centreX, width - centreX, centreY * aspect, (height - centreY) * aspect);
  const cropHeight = cropWidth / aspect;
  // Leave 6% clear on every side even after composing the final photo.
  if (width * (maxX - minX) / 2 > cropWidth * .88 ||
      height * (maxY - minY) / 2 > cropHeight * .88) return null;
  return { x: x + centreX - cropWidth / 2, y: y + centreY - cropHeight / 2, width: cropWidth, height: cropHeight };
}
