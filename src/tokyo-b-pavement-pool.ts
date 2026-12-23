import { ROAD_UV_METRES } from './geometry.ts';
import { TOKYO_BRANCH_LANE, TOKYO_SHORTCUTS, tokyoShortcutUvRun } from './tokyo-shortcuts.ts';

/** The neon asphalt textures have separate material/cache slots; Tokyo owns the tour slot. */
export function usesTokyoBPool(id: string, key: string): boolean {
  return id === 'neon-asphalt' && /^neon-asphalt:(?:medium|high|ultra):tour$/.test(key);
}

/** Whole texture repeats added to u on B's deck: the grain does not move, and the shader can tell B from every other road. */
export const TOKYO_B_UV_LABEL = -8;
/** The viaduct generator hangs a lamp pair on every third segment of B's parapets, between i-.50 and i-.44. */
export const TOKYO_B_LAMPS = { first: 15, last: 111, every: 3, back: .47 } as const;

const VIA_B = TOKYO_SHORTCUTS[1], SEGMENTS = 144;
const { first, last, every, back } = TOKYO_B_LAMPS;
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** CPU mirror of the shader below, for evidence and leakage regression. */
export function tokyoBPoolAtUV(u: number, v: number, wet: number) {
  if (!(wet > .05 && u < -2)) return 0;
  const across = Math.abs((u - TOKYO_B_UV_LABEL - .5) * ROAD_UV_METRES - TOKYO_BRANCH_LANE);
  const segment = (v * ROAD_UV_METRES - VIA_B.from) * SEGMENTS / tokyoShortcutUvRun(VIA_B);
  const lamp = clamp(Math.floor((segment + back) / every + .5) * every, first, last) - back;
  const along = Math.abs(segment - lamp) * (VIA_B.to - VIA_B.from) / SEGMENTS;
  return smooth(2.1, 3.1, across) * (1 - smooth(3.3, 4.15, across)) * (1 - smooth(.35, 7.5, along));
}

let opaque: string | undefined;
export function tokyoBPoolOpaque() {
  if (opaque) return opaque;
  const f = (value: number) => value.toFixed(6);
  return opaque = `
if (wetness > .05 && tokyoBDeckUv.x < -2.) {
  float across = abs((tokyoBDeckUv.x - ${f(TOKYO_B_UV_LABEL + .5)}) * ${f(ROAD_UV_METRES)} - ${f(TOKYO_BRANCH_LANE)});
  float segment = (tokyoBDeckUv.y * ${f(ROAD_UV_METRES)} - ${f(VIA_B.from)}) * ${f(SEGMENTS / tokyoShortcutUvRun(VIA_B))};
  float lamp = clamp(floor((segment + ${f(back)}) / ${f(every)} + .5) * ${f(every)}, ${f(first)}, ${f(last)}) - ${f(back)};
  float along = abs(segment - lamp) * ${f((VIA_B.to - VIA_B.from) / SEGMENTS)};
  float spill = smoothstep(2.1, 3.1, across) * (1. - smoothstep(3.3, 4.15, across)) * (1. - smoothstep(.35, 7.5, along));
  // Wet grain breaks the streak: facets tilted to the viewer catch the lamp, and distance smooths them out.
  float glint = clamp(1. + 8. * (normal.z - nonPerturbedNormal.z), .35, 2.);
  vec3 tokyoBDeckWarm = vec3(.38,.185,.065);
  outgoingLight += tokyoBDeckWarm * spill * glint * wetness * (.66 + .34 * puddle);
}
`;
}
