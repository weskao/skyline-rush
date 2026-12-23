import * as THREE from 'three';
import { VOLCANIC_CROWN_COURSE_GRAPH, sampleVolcanicRoute, volcanicEdgeLength } from './volcanic-crown.ts';
import { hasVolcanicLavaBanks } from './volcanic-lava-banks.ts';

const ROW = 24, TAPER = 90, SPACING = 60;
/** Right side with no other road, branch or flight line within 170 m, in edge metres. A run goes on across an edge. */
const RUNS: readonly (readonly [first: string, from: number, last: string, to: number])[] = [
  ['ground-4', 1392, 'ground-5', 1260], ['ground-6', 180, 'ground-6', 1916],
  ['ground-7', 120, 'ground-7', 1080], ['ground-8', 60, 'ground-9', 1440],
];
const start = new Map<string, number>();
{ let at = 0; for (const id of VOLCANIC_CROWN_COURSE_GRAPH.groundRoute) { start.set(id, at); at += volcanicEdgeLength(id); } }
const grain = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
/** Across from the foot and height over the road: scree, cliff, ledge, cliff, crest. */
const FACE = [[0, 0], [9, -12], [20, 0], [36, 4], [47, 17], [66, 21]] as const;

function runAt(edge: string): { from: number; to: number; low: number; high: number } | undefined {
  const at = start.get(edge);
  if (at === undefined) return undefined;
  for (const [first, a, last, b] of RUNS) {
    const low = start.get(first)! + a, high = start.get(last)! + b;
    if (low < at + volcanicEdgeLength(edge) && high > at) return { from: low - at, to: high - at, low, high };
  }
  return undefined;
}

/** The rock is a grid of whole rows; every chunk works it out again, so the falls can lie on the same facets. */
function faceGrid(edge: string, from: number, to: number, half: number): { a: number; step: number; rows: THREE.Vector3[][] } | undefined {
  const run = runAt(edge);
  if (!run) return undefined;
  const a = Math.max(from, run.from), b = Math.min(to, run.to);
  if (b - a < 1) return undefined;
  const count = Math.max(1, Math.round((b - a) / ROW)), step = (b - a) / count, banks = hasVolcanicLavaBanks(edge);
  const foot = banks ? -22.6 : -19.6, base = banks ? 70.5 : 57;
  const rows = Array.from({ length: count + 1 }, (_, i) => {
    const s = i === count ? b : a + step * i, d = start.get(edge)! + s, f = sampleVolcanicRoute(edge, s);
    const rise = THREE.MathUtils.smoothstep(Math.min(d - run.low, run.high - d), 0, TAPER);
    return FACE.map(([out, up], j) => {
      // Slow waves move ridges and gullies along the face; the grain breaks each column into facets.
      const wave = (Math.sin(d * .021 + j * .5) * 5 + Math.sin(d * .0087 + 1.1) * 6) * (j > 1 ? j / 5 : 0);
      const rough = (grain(d * .13 + j * 7) - .5) * (j > 3 ? 8 : 4.5);
      const across = half + base + (j ? out + Math.sin(d * .034 + j) * 4 + (grain(d * .22 + j) - .5) * 5 : 0);
      const height = foot + (j ? (up + wave + rough - foot) * rise : 0);
      return new THREE.Vector3(...f.point.map((v, n) => v + f.right[n]! * across + f.up[n]! * height) as [number, number, number]);
    });
  });
  return { a, step, rows };
}

/** Adds vertices to a geometry, at the end or before vertex `at`. */
function append(geometry: THREE.BufferGeometry, points: THREE.Vector3[], faces: number[],
  at = geometry.getAttribute('position').count): { vertex: number; count: number; index: number } {
  const old = Array.from(geometry.getAttribute('position').array), count = points.length;
  old.splice(at * 3, 0, ...points.flatMap(p => p.toArray()));
  const index = Array.from(geometry.index!.array, i => i < at ? i : i + count);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(old, 3));
  geometry.setIndex([...index, ...faces.map(i => i + at)]);
  geometry.computeVertexNormals();
  return { vertex: at, count, index: index.length };
}

/** Opaque rock for the foundation draw. The foundation has no map, so the new corners need no UV of their own. */
export function appendVolcanicRock(bed: THREE.BufferGeometry, points: THREE.Vector3[], faces: number[]) {
  const uvs = Array.from(bed.getAttribute('uv').array), added = append(bed, points, faces);
  while (uvs.length < bed.getAttribute('position').count * 2) uvs.push(0);
  bed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return added;
}

/** The far bank of the lava river: a stepped basalt hillside in the opaque foundation draw. */
export function addVolcanicLavaHillside(bed: THREE.BufferGeometry, edge: string, from: number, to: number, half: number): void {
  const grid = faceGrid(edge, from, to, half);
  if (!grid) return;
  const { rows, a } = grid, columns = FACE.length, faces: number[] = [];
  for (let i = 1; i < rows.length; i++) for (let j = 1; j < columns; j++) {
    const v = i * columns + j;
    faces.push(v - columns - 1, v - columns, v - 1, v - columns, v, v - 1);
  }
  bed.userData.hillside = { ...appendVolcanicRock(bed, rows.flat(), faces), columns, open: start.get(edge)! + a === runAt(edge)!.low };
}

/** Lava running down that face into the river, in the river's own draw. The last chunk of an edge whose river
 * is aligned across a join keeps its vertices. */
export function addVolcanicLavaFalls(river: THREE.BufferGeometry, edge: string, from: number, to: number, half: number): void {
  const grid = faceGrid(edge, from, to, half), run = runAt(edge), origin = start.get(edge)!;
  if (!grid || !run || (to >= volcanicEdgeLength(edge) && ['ground-5', 'ground-6', 'ground-7'].includes(edge))) return;
  const { rows, a, step } = grid, points: THREE.Vector3[] = [], faces: number[] = [], fallUvs: number[] = [];
  const lift = new THREE.Vector3(...sampleVolcanicRoute(edge, (from + to) / 2).right).multiplyScalar(-1).setY(1);
  /** On the facet itself: `k` is the column, counted from the foot. */
  const onRock = (s: number, k: number): THREE.Vector3 => {
    const i = Math.min(rows.length - 2, Math.max(0, Math.floor((s - a) / step))), j = Math.min(FACE.length - 2, Math.floor(k));
    const u = (s - a) / step - i, t = k - j;
    const p = rows[i]![j]!, q = rows[i]![j + 1]!, r = rows[i + 1]![j]!, w = rows[i + 1]![j + 1]!;
    return u + t <= 1 ? p.clone().addScaledVector(r, u).addScaledVector(p, -u - t).addScaledVector(q, t).add(lift)
      : w.clone().addScaledVector(q, 1 - u).addScaledVector(r, 1 - t).addScaledVector(w, u + t - 2).add(lift);
  };
  for (let n = Math.ceil((origin + from) / SPACING); n * SPACING < origin + to; n++) {
    const s = n * SPACING - origin + (grain(n) - .5) * 14;
    if (s < Math.max(from, run.from + TAPER) + 14 || s > Math.min(to, run.to - TAPER) - 14) continue;
    const broad = n % 3 === 0, width = broad ? 5 + grain(n * 5) * 3 : 2.2 + grain(n * 3) * 1.6;
    const top = broad ? 4.7 : 3 + grain(n * 7) * 1.2, first = points.length, steps = 14;
    for (let i = 0; i <= steps; i++) {
      const bend = Math.sin(i * .9 + n) * 2 + Math.sin(i * .37 + n * 2) * 3;
      const wide = width * (.55 + .5 * i / steps + .15 * Math.sin(i * 1.7 + n));
      for (const side of [-1, 1]) {
        points.push(onRock(s + bend + side * wide, top * (1 - i / steps)));
        // x + 2 marks a fall for the shader; its middle samples the liquid core of the river.
        fallUvs.push(2 + (side < 0 ? .36 : .68), (origin + s) / 240 + (steps - i) * .02);
      }
      if (i) { const v = first + i * 2; faces.push(v - 2, v - 1, v, v - 1, v + 1, v); }
    }
  }
  if (!points.length) return;
  // Behind the first row: the river's own ends stay first and last, where the next chunk picks up its flow.
  river.userData.hillside = append(river, points, faces, 2);
  const uvs = Array.from(river.getAttribute('uv').array);
  uvs.splice(4, 0, ...fallUvs);
  river.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
}

// The track's fog colour; its palette module would pull every tour scene into this chunk.
const haze = new THREE.Color('#462024');
/** The river has no fog. The falls stand up to 1.6 km away, so they fade like the rock they run down. */
export const LAVA_FALL_VERTEX = `
varying vec2 vUv;
varying float vFallAway;
void main(){ float fall=step(1.5,uv.x); vUv=vec2(uv.x-2.0*fall,uv.y);
  vec4 view=modelViewMatrix*vec4(position,1.0); vFallAway=fall*length(view.xyz)*.0013; gl_Position=projectionMatrix*view; }
`;
export const LAVA_FALL_HAZE = `mix(vec3(${haze.toArray().map(v => v.toFixed(4)).join(',')}),base,exp(-vFallAway*vFallAway))`;
