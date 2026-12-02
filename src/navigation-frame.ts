interface Point { x: number; y: number }
export const NAVIGATION_SCALE = .125;
export const NAVIGATION_ANCHOR = { x: 56, y: 76 } as const;
/** World X/Z (metres) to a forward-up HUD with one uniform scale. */
export function navigationFrame(origin: Point, direction: Point) {
  const heading = Math.hypot(direction.x, direction.y) > 1e-6
    ? Math.atan2(direction.y, direction.x) : -Math.PI / 2;
  const angle = -Math.PI / 2 - heading;
  const cos = Math.cos(angle) * NAVIGATION_SCALE, sin = Math.sin(angle) * NAVIGATION_SCALE;
  return {
    transform: `translate(56 76) rotate(${(angle * 180 / Math.PI).toFixed(2)}) scale(${NAVIGATION_SCALE}) translate(${-origin.x} ${-origin.y})`,
    project(p: Point): Point {
      const x = p.x - origin.x, y = p.y - origin.y;
      return { x: 56 + x * cos - y * sin, y: 76 + x * sin + y * cos };
    },
  };
}
