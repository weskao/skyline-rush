/** Geometry for the one live speed face; the simulation still owns the reading. */
const EDGE = 96;
export const SPEED_DIAL_CENTER_Y = 94;
export const SPEED_DIAL_SEGMENTS = 24;

export function speedDialAngle(fraction: number): number {
  return -EDGE + Math.max(0, Math.min(1, fraction)) * EDGE * 2;
}

function dialPoint(angle: number, radius: number): string {
  const radians = angle * Math.PI / 180;
  const x = 100 + Math.sin(radians) * radius;
  const y = SPEED_DIAL_CENTER_Y - Math.cos(radians) * radius;
  return `${x.toFixed(2)} ${y.toFixed(2)}`;
}

export function speedDialArc(radius: number): string {
  return `M${dialPoint(-EDGE, radius)} A${radius} ${radius} 0 1 1 ${dialPoint(EDGE, radius)}`;
}

export const speedDialIndexMarks = Array.from({ length: 13 }, (_, index) => {
  const angle = speedDialAngle(index / 12);
  return `M${dialPoint(angle, index % 2 === 0 ? 67 : 70)} L${dialPoint(angle, 74)}`;
}).join(' ');
