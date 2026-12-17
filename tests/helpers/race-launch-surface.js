export const launchSurface = button => button.evaluate(node => {
  const face = getComputedStyle(node, '::after');
  const bevel = getComputedStyle(node, '::before');
  return { face: face.backgroundImage, outline: bevel.clipPath, fill: face.clipPath, hover: face.filter, animation: bevel.animationName, duration: bevel.animationDuration };
});
