// Tokyo Afterdark road relief: manholes, drain grates, expansion joints and asphalt repair patches from the baked decal
// atlas (assets-src/tokyo-road-decals/README.md). The plan is keyed by ABSOLUTE station slots, so any 120 m chunk
// agrees with its neighbours; a chunk is one merged mesh on one shared material. Nothing here moves a collision,
// pickup or road frame: the quads only lie ~1 cm above the asphalt.
import {
  BufferGeometry, Float32BufferAttribute, MeshStandardMaterial, Mesh, NoColorSpace, SRGBColorSpace, Uint16BufferAttribute,
  type Texture,
} from 'three';
import { trackFrame } from './track-paths.ts';
import { RACE_TRACKS } from './game.js';
import { blocksTokyoShortcut, TOKYO_BRANCH_GUIDE, TOKYO_SHORTCUTS } from './tokyo-shortcuts.ts';

/** Equals assets-src/tokyo-road-decals/atlas.json `cells` (a test pins it): uv [u0, v0, u1, v1], metres [u, v]. */
export const DECAL_CELLS = {
  manhole: { uv: [0.017578, 0.517578, 0.482422, 0.982422], metres: [1, 1] },
  grate: { uv: [0.517578, 0.633789, 0.982422, 0.866211], metres: [1, 0.5] },
  joint: { uv: [0.017578, 0.226562, 0.484375, 0.273438], metres: [3.515, 0.353] },
  patch: { uv: [0.520508, 0.09375, 0.982422, 0.40332], metres: [2.385, 1.598] },
} as const;
export type DecalCell = keyof typeof DECAL_CELLS;
export interface DecalPlacement { cell: DecalCell; at: number; lateral: number; yaw: number }

const TRACK = 'tokyo';
const GUTTER = 14.3; // the grate's centre line, between the driven width and the 15 m kerb
const JOINT_CELLS = 8; // 8 x 3.515 m spans the road without touching the kerb
const REMOVES_ROAD = new Set(['gap']); // Tokyo has none today; a section of such a type gets no decals
/** Lift above the asphalt per cell: decals that overlap never share a depth. */
const LIFT: Record<DecalCell, number> = { patch: .010, manhole: .013, grate: .013, joint: .016 };

/** Deterministic [0, 1) from an absolute slot and a salt: never a position in a window. */
function unit(slot: number, salt: number): number {
  let h = Math.imul(slot ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(salt + 1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

interface Family { cell: DecalCell; every: number; jitter: number; salt: number; lateral(r: number, k: number): number; yaw(r: number): number }
const LANES = [-6.5, -2.2, 2.2, 6.5];
const FAMILIES: readonly Family[] = [
  { cell: 'manhole', every: 75, jitter: .3, salt: 11, lateral: r => LANES[Math.floor(r * 4)]! + (unit(Math.floor(r * 1e6), 5) - .5) * 1.2, yaw: r => r * Math.PI * 2 },
  // The long axis runs along the road, in the gutter.
  { cell: 'grate', every: 48, jitter: .4, salt: 21, lateral: () => -GUTTER, yaw: () => Math.PI / 2 },
  { cell: 'grate', every: 48, jitter: .4, salt: 31, lateral: () => GUTTER, yaw: () => Math.PI / 2 },
  { cell: 'patch', every: 100, jitter: .5, salt: 41, lateral: r => (r - .5) * 20, yaw: r => (r < .5 ? 0 : Math.PI / 2) + (r - .5) * .2 },
  { cell: 'patch', every: 160, jitter: .5, salt: 51, lateral: r => (r - .5) * 20, yaw: r => (r < .5 ? Math.PI / 2 : 0) + (r - .5) * .2 },
];
const JOINT = { every: 120, jitter: .3, salt: 61 };

function stationOf(slot: number, every: number, jitter: number, salt: number): number {
  return (slot + .5 - jitter / 2 + jitter * unit(slot, salt)) * every;
}

const jointLateral = (cell: number) => (cell - (JOINT_CELLS - 1) / 2) * DECAL_CELLS.joint.metres[0];

/** Where a branch leaves or rejoins, a joint across the road reads as a broken seam: along its guide lines, or under its deck. */
function atBranchJoin(at: number): boolean {
  if (TOKYO_SHORTCUTS.some(({ from, to }) => (at >= from - TOKYO_BRANCH_GUIDE.before && at <= from) || (at >= to && at <= to + TOKYO_BRANCH_GUIDE.after))) return true;
  const { point, right } = trackFrame(TRACK, at, true);
  return Array.from({ length: JOINT_CELLS }, (_, i) => jointLateral(i)).some(x => blocksTokyoShortcut(point.x + right[0]! * x, point.z + right[2]! * x, 0));
}

/** Every decal whose station is in [start, end), in slot order. Never past the track; never where the road is removed. */
export function tokyoRoadDecalPlan(start: number, end: number): DecalPlacement[] {
  const track = RACE_TRACKS[TRACK]!, plan: DecalPlacement[] = [];
  const hidden = (at: number) => track.sections.some(s => REMOVES_ROAD.has(s.type) && at >= s.from && at <= s.to);
  const keep = (at: number) => at >= start && at < end && at >= 0 && at <= track.length && !hidden(at);
  for (const { cell, every, jitter, salt, lateral, yaw } of FAMILIES) {
    for (let slot = Math.floor(start / every) - 1; slot <= Math.floor(end / every) + 1; slot++) {
      const at = stationOf(slot, every, jitter, salt);
      if (!keep(at)) continue;
      const r = unit(slot, salt + 1);
      plan.push({ cell, at, lateral: lateral(r, slot), yaw: yaw(unit(slot, salt + 2)) });
    }
  }
  const { every, jitter, salt } = JOINT;
  for (let slot = Math.floor(start / every) - 1; slot <= Math.floor(end / every) + 1; slot++) {
    const at = stationOf(slot, every, jitter, salt);
    if (!keep(at) || atBranchJoin(at)) continue;
    for (let i = 0; i < JOINT_CELLS; i++) plan.push({ cell: 'joint', at, lateral: jointLateral(i), yaw: 0 });
  }
  return plan;
}

/** One mesh for the decals of [start, end), or null when there are none. Own geometry: the chunk frees it with the chunk. */
export function tokyoRoadDecalMesh(material: MeshStandardMaterial, start: number, end: number): Mesh | null {
  const plan = tokyoRoadDecalPlan(start, end);
  if (!plan.length) return null;
  const positions = new Float32Array(plan.length * 12), normals = new Float32Array(plan.length * 12);
  const uvs = new Float32Array(plan.length * 8), indices = new Uint16Array(plan.length * 6);
  plan.forEach(({ cell, at, lateral, yaw }, q) => {
    const { point, right, forward, up } = trackFrame(TRACK, at, true);
    const { uv: [u0, v0, u1, v1], metres: [w, l] } = DECAL_CELLS[cell];
    const c = Math.cos(yaw), s = Math.sin(yaw), lift = LIFT[cell];
    // u runs along `across`, v along `along`: across x along = up, so the normal map reads right with derivative tangents.
    const across = [0, 1, 2].map(i => right[i]! * c + forward[i]! * s), along = [0, 1, 2].map(i => forward[i]! * c - right[i]! * s);
    for (let corner = 0; corner < 4; corner++) {
      const fu = corner & 1, fv = corner >> 1, x = (fu - .5) * w, y = (fv - .5) * l, o = q * 12 + corner * 3;
      for (let i = 0; i < 3; i++) {
        positions[o + i] = [point.x, point.y, point.z][i]! + right[i]! * lateral + up[i]! * lift + across[i]! * x + along[i]! * y;
        normals[o + i] = up[i]!;
      }
      uvs[q * 8 + corner * 2] = u0 + fu * (u1 - u0);
      uvs[q * 8 + corner * 2 + 1] = v0 + fv * (v1 - v0);
    }
    indices.set([0, 1, 2, 1, 3, 2].map(i => q * 4 + i), q * 6);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(new Uint16BufferAttribute(indices, 1));
  geometry.computeBoundingSphere();
  const mesh = new Mesh(geometry, material);
  mesh.name = 'Tokyo road decals';
  mesh.renderOrder = 1; // no depth written, so never by material id: road, decals, shortcut decks (2), arrows (3)
  mesh.userData.ownGeometry = true;
  return mesh;
}

export interface TokyoRoadDecals { material: MeshStandardMaterial; dispose(): void }
const FILES = { map: 'decals_basecolor_1k.ktx2', normalMap: 'decals_normal_1k.ktx2' } as const;

/** Both KTX2 maps through the asset host's loader; null (and nothing leaked) when either fails. */
export async function loadTokyoRoadDecals(id: string, load: (file: { url: string }) => Promise<Texture>, anisotropy = 1): Promise<TokyoRoadDecals | null> {
  const [map, normalMap] = await Promise.allSettled([FILES.map, FILES.normalMap].map(name => load({ url: `materials/${id}/${name}` })));
  if (map?.status !== 'fulfilled' || normalMap?.status !== 'fulfilled') {
    for (const entry of [map, normalMap]) if (entry?.status === 'fulfilled') entry.value.dispose();
    return null;
  }
  map.value.colorSpace = SRGBColorSpace;
  normalMap.value.colorSpace = NoColorSpace;
  for (const texture of [map.value, normalMap.value]) { texture.flipY = false; texture.anisotropy = anisotropy; }
  // alphaTest, not blending: no sort against the transparent glass, and no halo on the wet mirror asphalt.
  const material = new MeshStandardMaterial({
    name: 'tokyo_road_decals', map: map.value, normalMap: normalMap.value, alphaTest: .5, roughness: .85, metalness: 0,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  return { material, dispose() { material.dispose(); map.value.dispose(); normalMap.value.dispose(); } };
}
