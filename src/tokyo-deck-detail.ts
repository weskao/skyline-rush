// Tokyo rail deck relief the kit GLB has no bytes or triangles left for (world-tour.md): sleepers, fastener plates and
// ballast on both slab tracks, a sealed joint between the 28 m spans, and the train's light on the deck, running with it (window
// spill along both sides, a headlight pool ahead, a red one behind). Two merged meshes of flat quads, 1-2 cm over the
// surface they lie on and never above the rail heads the car drives on (drivable-structures.md). No collision changes.
import {
  AdditiveBlending, BufferGeometry, ClampToEdgeWrapping, DataTexture, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, RepeatWrapping, SRGBColorSpace, Vector3,
} from 'three';
import { TOKYO_RAIL, TOKYO_TRAIN, tokyoTrainParts } from './tokyo-layout.ts';
import { createTokyoPlacer } from './tokyo-placement.ts';

// assets-src/tokyo-afterdark/rail_viaduct.py: deck 8.40, slabs 8.44 (2.6 m wide on x = -3 and 3), gauge 1.49, spans 28 m.
const DECK = 8.40 * TOKYO_RAIL.heightScale, SLAB = 8.44 * TOKYO_RAIL.heightScale;
const TRACKS = [-3, 3], SLAB_HALF = 1.3, GAUGE = 1.49, SPAN = 28, SLEEPER_PITCH = .65, EDGE = 12.3;
const TILE = 64;

const speck = (x: number, y: number) => { const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return h - Math.floor(h); };

/** Left half: one sleeper pitch of a slab track (u across 2.6 m). Right half: the joint sealant. v repeats. */
function trackTexture(): DataTexture {
  const data = new Uint8Array(TILE * 2 * TILE * 4);
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE * 2; x++) {
    const u = (x + .5) / TILE, noise = speck(x, y);
    let rgb = [.07, .07, .08]; // sealant
    if (x < TILE) {
      const rail = Math.min(...[-1, 1].map(side => Math.abs(u - .5 - side * GAUGE / 2 / (SLAB_HALF * 2))));
      const sleeper = y >= 20 && y < 44 && u > .06 && u < .94;
      const ballast = .13 + .12 * noise, concrete = .40 + .07 * noise;
      rgb = sleeper ? [concrete, concrete, concrete * .97] : [ballast, ballast * .97, ballast * .92];
      if (rail < .09 && !sleeper) rgb = rgb.map((c, i) => (c + [.30, .17, .09][i]!) / 2); // brake dust beside the rail
      if (sleeper && rail < .055 && y >= 24 && y < 40) rgb = Math.abs(rail - .035) < .012 && Math.abs(y - 32) < 2 ? [.5, .5, .48] : [.12, .12, .13];
    }
    data.set([...rgb.map(c => Math.round(c * 255)), 255], (y * TILE * 2 + x) * 4);
  }
  const texture = new DataTexture(data, TILE * 2, TILE);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = ClampToEdgeWrapping; texture.wrapT = RepeatWrapping;
  texture.generateMipmaps = true; texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/** Quads as [lateral0, lateral1, height, from, to] in metres along the road; `to - from` may be negative. */
type Quad = readonly [number, number, number, number, number];
export const tokyoDeckSpans = () => Array.from({ length: Math.round((TOKYO_RAIL.to - TOKYO_RAIL.from) / SPAN) }, (_, i) => TOKYO_RAIL.from + SPAN / 2 + i * SPAN);
/** `dir` -1: the train runs toward the start, so the headlight pool lies before its low end and the red one past its high end. */
export function tokyoTrainLightQuads(dir = 1): Quad[] {
  const parts = tokyoTrainParts(), low = parts[0]!.from, high = parts.at(-1)!.to, { lateral } = TOKYO_TRAIN;
  const [head, tail] = dir > 0 ? [high, low] : [low, high];
  // Head pool, tail pool, then the window spill beside each solid part (a part is straight; the train bends with the deck).
  return [
    [lateral - SLAB_HALF, lateral + SLAB_HALF, SLAB + .016, head, head + dir * 9], [lateral - SLAB_HALF, lateral + SLAB_HALF, SLAB + .016, tail, tail - dir * 5],
    ...parts.flatMap(({ from, to, left, right }): Quad[] => [[left, left - 2, DECK + .012, from, to], [right, right + 2, DECK + .012, from, to]]),
  ];
}

const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const;

export function createTokyoDeckDetail() {
  const place = createTokyoPlacer(), pose = new Object3D(), corner = new Vector3(), station = { at: 0, lateral: 0 };
  const track = { positions: [] as number[], uvs: [] as number[], colors: [] as number[] }, light = { positions: [] as number[], uvs: [] as number[], colors: [] as number[] };
  // Each quad is straight in the frame of the span it lies on, as the kit's 28 m span is, so it never slides off a slab on the bend.
  function corners([l0, l1, height, from, to]: Quad, shift: number, out: { [index: number]: number }, offset: number) {
    const mid = (from + to) / 2;
    // A quad that would leave the deck (the train runs on past both ends, tokyo-train-motion.ts) collapses to a point on its end.
    const on = Math.min(from, to) + shift >= TOKYO_RAIL.from && Math.max(from, to) + shift <= TOKYO_RAIL.to;
    station.at = on ? mid + shift : Math.min(TOKYO_RAIL.to, Math.max(TOKYO_RAIL.from, mid + shift));
    place(pose, station);
    for (let k = 0; k < CORNERS.length; k++) {
      const [a, b] = CORNERS[k]!;
      // Local z points back along the road (tokyo-placement.ts).
      if (on) corner.set(a ? l1 : l0, height, -((b ? to : from) - mid)); else corner.set(l0, height, 0);
      corner.applyMatrix4(pose.matrix);
      out[offset + k * 3] = corner.x; out[offset + k * 3 + 1] = corner.y; out[offset + k * 3 + 2] = corner.z;
    }
  }
  function quad(out: typeof track, shape: Quad, uv: readonly [number, number, number, number], rgb: readonly [number[], number[]]) {
    corners(shape, 0, out.positions, out.positions.length);
    for (const [a, b] of CORNERS) {
      out.uvs.push(a ? uv[1] : uv[0], b ? uv[3] : uv[2]);
      out.colors.push(...rgb[a]!);
    }
  }
  const white: readonly [number[], number[]] = [[1, 1, 1], [1, 1, 1]];
  for (const at of tokyoDeckSpans()) {
    for (const x of TRACKS) quad(track, [x - SLAB_HALF, x + SLAB_HALF, SLAB + .008, at - SPAN / 2, at + SPAN / 2], [.004, .496, 0, SPAN / SLEEPER_PITCH], white);
    if (at + SPAN / 2 >= TOKYO_RAIL.to) continue;
    for (const [l0, l1] of [[-EDGE, TRACKS[0]! - SLAB_HALF], [TRACKS[0]! + SLAB_HALF, TRACKS[1]! - SLAB_HALF], [TRACKS[1]! + SLAB_HALF, EDGE]]) {
      quad(track, [l0!, l1!, DECK + .008, at + SPAN / 2 - .06, at + SPAN / 2 + .06], [.75, .75, 0, 0], white);
    }
  }
  const trainLight = tokyoTrainLightQuads(), backward = tokyoTrainLightQuads(-1), [head, tail, ...spill] = trainLight;
  const off = [0, 0, 0], warm = [.24, .18, .1], lamp = [.3, .27, .2], red = [.3, .03, .02];
  quad(light, head!, [0, 1, 0, 1], [lamp, lamp]); quad(light, tail!, [0, 1, 0, 1], [red, red]);
  for (const side of spill) quad(light, side, [0, 1, 0, 1], [warm, off]);

  function mesh(name: string, { positions, uvs, colors }: typeof track, material: MeshStandardMaterial | MeshBasicMaterial) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const made = new Mesh(geometry, material);
    made.name = name;
    return made;
  }
  const map = trackTexture();
  const meshes = [
    mesh('Tokyo rail deck track', track, new MeshStandardMaterial({ name: 'tokyo_deck_track', map, roughness: .92, metalness: 0,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })),
    mesh('Tokyo train light on the deck', light, new MeshBasicMaterial({ name: 'tokyo_train_light', vertexColors: true,
      side: DoubleSide, blending: AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })),
  ];
  const lit = meshes[1]!.geometry, litPosition = lit.getAttribute('position') as Float32BufferAttribute;
  return {
    meshes,
    /** The train light follows the train (tokyo-train-motion.ts): its quads rewritten in place, never a new buffer. NaN (no
     *  train on the line) hides it; `dir` is the sign of the train's speed. */
    move(shift: number, dir = 1) {
      meshes[1]!.visible = !Number.isNaN(shift);
      if (!meshes[1]!.visible) return;
      const quads = dir < 0 ? backward : trainLight;
      for (let i = 0; i < quads.length; i++) corners(quads[i]!, shift, litPosition.array, i * 18);
      litPosition.needsUpdate = true;
      lit.computeBoundingSphere();
    },
    dispose() { map.dispose(); for (const { geometry, material } of meshes) { geometry.dispose(); material.dispose(); } },
  };
}
