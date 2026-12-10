import { profileRoad } from './track-profile-road.ts';
import { TOKYO_CROSSING, TOKYO_RAIL, TOKYO_SIDE_STREETS } from './tokyo-layout.ts';
import { blocksTokyoShortcut, TOKYO_SHORTCUTS } from './tokyo-shortcuts.ts';
import { tokyoStreetInfraPlan, type TokyoInfraItem } from './tokyo-street-infra-plan.ts';

export type TokyoSafetyKind = 'delineator' | 'mount' | 'passive-stud' | 'led-stud' | 'separator' | 'hazard' |
  'chevron-left' | 'chevron-right' | 'drum' | 'cone' | 'barricade' | 'bollard' | 'wall-reflector';
export type TokyoSafetyItem = {
  kind: TokyoSafetyKind; at: number; lateral: number; height: number;
  yaw?: number; branch?: 'A'; scale?: readonly [number, number, number];
};

const SIDES = [-1, 1] as const;
const PAVEMENT = -.025;
const road = profileRoad('tokyo')!;
// Cross-street trains and a vending machine already occupy these shoulder points.
const OCCUPIED_LEFT = new Set([2266, 7706]);
const OCCUPIED_RIGHT = new Set([1938, 2210, 6186, 6858, 7026]);

/** The alley uses the existing GLB and its existing Low fallback, moved into A's own road frame. */
export const tokyoShortcutMirrors: readonly (TokyoInfraItem & { branch: 'A' })[] = [
  { piece: 'curve_mirror', branch: 'A', at: 2158, lateral: -6.35, height: .09, yaw: .63 },
  { piece: 'curve_mirror', branch: 'A', at: 2474, lateral: 6.45, height: .09, yaw: -.68 },
  { piece: 'curve_mirror', branch: 'A', at: 2684, lateral: -6.35, height: .09, yaw: .63 },
];

function openShoulder(at: number, lateral: number, radius: number) {
  if (Math.abs(at - TOKYO_CROSSING) < 44 || TOKYO_SIDE_STREETS.some(link => Math.sign(lateral) === link.side &&
    at > link.from - 6 && at < link.to + 6)) return false;
  const [x, z] = road.point(at, lateral);
  return !blocksTokyoShortcut(x, z, radius);
}

/** Absolute stations keep the same placements when the scene rebases, changes tier or revisits a sector. */
export function planTokyoRoadSafety(): TokyoSafetyItem[] {
  const items: TokyoSafetyItem[] = [];
  function add(kind: TokyoSafetyKind, at: number, lateral: number, height = PAVEMENT, yaw?: number) {
    if (openShoulder(at, lateral, 1)) items.push({ kind, at, lateral, height, yaw });
  }
  for (const side of SIDES) {
    // Shoulder furniture leaves the junction, train deck, worksite and charging bores to their own treatments.
    for (const [from, to, step] of [[50, 600, 66], [1382, 3120, 68], [4594, 4870, 51], [5313, 5446, 45],
      [6118, 7210, 56], [7238, 8170, 78], [8932, 10180, 62]] as const) {
      const occupied = side < 0 ? OCCUPIED_LEFT : OCCUPIED_RIGHT;
      for (let at = from + (side > 0 ? 12 : 0); at < to; at += step) {
        if (!occupied.has(at)) add('delineator', at, side * 15.46, -.12);
      }
    }
    // The first bore and the two charging roads use low-profile studs outside the travel lanes and cyan cues.
    for (const [from, to, step, kind, lateral, height] of [
      [140, 640, 32, 'passive-stud', 12.27, -.005], [820, 1400, 25, 'led-stud', 12.27, -.005],
      [3118, 4590, 38, 'passive-stud', 12.27, -.005], [4790, 4880, 16, 'led-stud', 12.27, -.005],
      [TOKYO_RAIL.to, 5449, 21, 'led-stud', 12.27, -.005], [5458, 6090, 28, 'led-stud', 12.91, -.005],
      [6098, 7178, 27, 'passive-stud', 12.27, -.005], [8150, 8220, 18, 'passive-stud', 12.27, -.005],
      [8228, 8900, 28, 'led-stud', 12.91, -.005], [8908, 10180, 34, 'passive-stud', 12.27, -.005],
    ] as const) {
      for (let at = from; at < to; at += step) add(kind, at, side * lateral, height);
    }
    // Stagger the low underpass reflectors away from every span's supporting columns.
    for (let at = TOKYO_RAIL.from + (side < 0 ? 7 : 21); at < TOKYO_RAIL.to; at += 28) {
      add('wall-reflector', at, side * 12.34, -.005);
    }
  }
  for (const rail of tokyoStreetInfraPlan()) {
    if (rail.piece === 'guardrail_w' && rail.at % 12 < 4) {
      // The foot overlaps the W-beam's end post; the lens faces race traffic on both kerbs.
      items.push({ kind: 'mount', at: rail.at + 1, lateral: rail.lateral, height: rail.height + .92 });
    }
  }
  worksite(add);
  for (const [from, lateral] of [[4768, -18.1], [5337, 18.3]] as const) {
    for (let i = 0; i < 3; i++) add('bollard', from + i * 2.2, lateral);
  }
  const [, bridge] = TOKYO_SHORTCUTS;
  // Protect the exposed shoulder after the split hatch. Low studs lead into the merge hatch.
  add('drum', bridge.from + 89, -14.15, -.015);
  for (const offset of [94, 99]) add('separator', bridge.from + offset, -14.15, -.015);
  for (const offset of [198, 192, 186]) add('passive-stud', bridge.to - offset, -12.27, -.005);
  for (const { at, lateral } of tokyoShortcutMirrors) {
    items.push({ kind: 'delineator', at: at - 7, lateral: Math.sign(lateral) * 5.95, height: .09,
      branch: 'A', scale: [.8, .84, .8] });
  }
  return items.sort((a, b) => a.at - b.at);
}

function worksite(add: (kind: TokyoSafetyKind, at: number, lateral: number, height?: number, yaw?: number) => void) {
  for (const at of [3156, 3264, 3422, 3511, 3607, 3744]) {
    add('barricade', at, 16.88, PAVEMENT, -.22);
    for (const delta of [-5, -2.6, 2.6, 5]) add('cone', at + delta, 16.66);
  }
  for (const at of [3178, 3185, 3192, 3335, 3342, 3349, 3558, 3565, 3572]) add('separator', at, 16.62);
  for (const at of [3268, 3534, 3852, 3984, 4105, 4226, 4353, 4462]) {
    const yaw = road.heading(at + 14) - road.heading(at - 14), turn = Math.sign(Math.sin(yaw));
    add(turn > 0 ? 'chevron-right' : 'chevron-left', at, -turn * 15.68, -.12);
  }
  for (const at of [3710, 3910, 4216, 4510]) {
    add('hazard', at, 16.64);
    add('drum', at + 1.5, 16.75);
  }
}
