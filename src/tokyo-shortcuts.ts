import { CubicBezierCurve3, Vector3 } from 'three';
import { ROAD_UV_METRES } from './geometry.ts';
import { profileRoad } from './track-profile-road.ts';
import type { Vec3 } from './sky-track.ts';

export const TOKYO_SHORTCUTS = [
  { id: 'A', from: 1950, to: 2830, side: -1, handle: 226, rise: 1.15 },
  { id: 'B', from: 7210, to: 8080, side: -1, handle: 246, rise: 4.2 },
] as const;
type Shortcut = typeof TOKYO_SHORTCUTS[number];
type Driver = { distance: number; altitude: number; x: number; tokyoShortcut?: Shortcut['id'] };
/** Amber guide lines lead into a branch this far before the split and run on this far after it rejoins. */
export const TOKYO_BRANCH_GUIDE = { before: 68, after: 57 } as const;
export const TOKYO_BRANCH_LANE = -7;
const lane = TOKYO_BRANCH_LANE;
export const TOKYO_BRANCH_LIMIT = 3.2;
// Painted white edge line, measured from the branch's dashed centre line.
export const TOKYO_SHORTCUT_EDGE_LINE = 4.09;
const curves = new Map<Shortcut, CubicBezierCurve3>();
const branchFor = (id?: string) => TOKYO_SHORTCUTS.find(branch => branch.id === id);

function curve(branch: Shortcut) {
  let result = curves.get(branch);
  if (!result) {
    const road = profileRoad('tokyo')!;
    const control = (at: number, reach: number) => {
      const [x, z] = road.point(at, lane), h = road.heading(at), pitch = road.pitch!(at);
      return new Vector3(x + reach * Math.sin(h), road.elevation!(at) + reach * Math.tan(pitch), z - reach * Math.cos(h));
    };
    result = new class extends CubicBezierCurve3 {
      override getPoint(t: number, target?: Vector3) {
        const point = super.getPoint(t, target);
        // Rise above the terrain, keeping the entry and rejoin grades tangent.
        point.y += branch.rise * (4 * t * (1 - t)) ** 2;
        return point;
      }
    }(control(branch.from, 0), control(branch.from, branch.handle),
      control(branch.to, -branch.handle), control(branch.to, 0));
    curves.set(branch, result);
  }
  return result;
}

export function tokyoShortcutFrame(branch: Shortcut, station: number) {
  const path = curve(branch), t = Math.max(0, Math.min(1, (station - branch.from) / (branch.to - branch.from)));
  const p = path.getPointAt(t), f = path.getTangentAt(t);
  const r = new Vector3(-f.z, 0, f.x).normalize(), up = r.clone().cross(f);
  return { point: { x: p.x, y: p.y, z: p.z }, forward: f.toArray() as Vec3, right: r.toArray() as Vec3, up: up.toArray() as Vec3 };
}

export function tokyoDriverFrame(id: string | undefined, at: number) {
  const branch = branchFor(id);
  return branch && at >= branch.from && at <= branch.to ? tokyoShortcutFrame(branch, at) : undefined;
}

// The odometer stays in main-road stations for rankings. Speed integrates metres on the selected road.
export function advanceTokyoCar(car: Driver, metres: number) {
  let branch = branchFor(car.tokyoShortcut);
  if (!branch) {
    branch = TOKYO_SHORTCUTS.find(b => car.distance <= b.from && car.distance + metres > b.from &&
      Math.abs(car.x - lane) <= TOKYO_BRANCH_LIMIT && car.altitude < 1);
    if (!branch) { car.distance += metres; return; }
    metres -= branch.from - car.distance;
    car.distance = branch.from;
    car.x -= lane;
    car.tokyoShortcut = branch.id;
  }
  const ratio = (branch.to - branch.from) / curve(branch).getLength();
  const remaining = (branch.to - car.distance) / ratio;
  if (metres < remaining) { car.distance += metres * ratio; return; }
  car.distance = branch.to + metres - remaining;
  car.x += lane;
  delete car.tokyoShortcut;
}

const corridor = new Map<Shortcut, Vector3[]>();
export function blocksTokyoShortcut(x: number, z: number, radius: number): boolean {
  const reachSquared = (radius + 7) ** 2;
  return TOKYO_SHORTCUTS.some(branch => {
    let points = corridor.get(branch);
    if (!points) {
      points = curve(branch).getSpacedPoints(Math.ceil(curve(branch).getLength() / 3));
      corridor.set(branch, points);
    }
    return points.some(point => (point.x - x) ** 2 + (point.z - z) ** 2 < reachSquared);
  });
}

/** Metres of road UV along a branch: the shorter arc drops whole texture repeats, so both ends meet the main road in phase. */
export function tokyoShortcutUvRun({ id, from, to }: Shortcut) {
  const span = to - from;
  return span - ROAD_UV_METRES * Math.round((span - tokyoShortcutGap(id, span)) / ROAD_UV_METRES);
}

export function tokyoShortcutGap(id: string, metres: number) {
  const branch = branchFor(id);
  return branch ? metres * curve(branch).getLength() / (branch.to - branch.from) : metres;
}
