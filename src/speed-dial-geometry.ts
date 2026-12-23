/** Geometry for the one live speed face; the simulation still owns the reading. */
const EDGE = 96;
export const SPEED_DIAL_CENTER_Y = 94;
export const SPEED_DIAL_SEGMENTS = 24;
/** Where the hot segments start (the 19th tick in reference-speed-face.css). */
export const SPEED_DIAL_REDLINE = 18 / (SPEED_DIAL_SEGMENTS - 1);
/** Drawn at 12 o'clock and rotated about the dial centre; its root stays outside the three-digit reading. */
export const speedDialNeedle = 'M97.4 37L100 15.5L102.6 37Z';

export function speedDialAngle(fraction: number): number {
  return -EDGE + Math.max(0, Math.min(1, fraction)) * EDGE * 2;
}

function dialPoint(angle: number, radius: number): string {
  const radians = angle * Math.PI / 180;
  const x = 100 + Math.sin(radians) * radius;
  const y = SPEED_DIAL_CENTER_Y - Math.cos(radians) * radius;
  return `${x.toFixed(2)} ${y.toFixed(2)}`;
}

export function speedDialArc(radius: number, from = 0): string {
  const start = speedDialAngle(from);
  return `M${dialPoint(start, radius)} A${radius} ${radius} 0 ${EDGE - start > 180 ? 1 : 0} 1 ${dialPoint(EDGE, radius)}`;
}

export const speedDialIndexMarks = Array.from({ length: 13 }, (_, index) => {
  const angle = speedDialAngle(index / 12);
  return `M${dialPoint(angle, index % 2 === 0 ? 67 : 70)} L${dialPoint(angle, 74)}`;
}).join(' ');
