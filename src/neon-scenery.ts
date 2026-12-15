// Task 5b steps 5 to 7: draws the Neon Downtown kits (neon-city.glb, neon-landmarks.glb) where neon-scenery-plan.ts
// puts them. One InstancedMesh per piece and LOD band; matrices are rewritten only when the chunk window, route or
// seed changes. The model cache handle owns the GLB geometry and materials; this layer owns its pools and the ground.
import * as THREE from 'three';
import type { ClassicRoad } from './classic-road-routes.ts';
import { NEON_CHUNK_METRES, NEON_GROUND, NEON_LAP, NEON_MAX_CHUNKS, NEON_PIECES, NEON_SHORE, NEON_TILE, NEON_YARD, neonChunkPlan, neonChunkWindow, type NeonKit, type NeonPiece, type NeonPlacement } from './neon-scenery-plan.ts';
import { REFLECT_LAYER } from './wet-reflection.ts';
import { createNeonUnderpassWash } from './neon-underpass-panel-wash.ts';
import { createBlossomMaterial } from './neon-blossom.ts';
import type { VfxQuality } from './vfx-settings.ts';

const PARKED = new THREE.Matrix4().makeTranslation(0, -1000, 0);
/** emissiveIntensity under the Neon race bloom (nightRain, threshold 0.9). The GLBs carry their offline-render
 *  strengths (city 6, landmarks 1 to 3), which clip to white. Each kit's neon tubes stay above the threshold so they
 *  glow, and its brightest texel (a blade sign, the cyan parapet band) within twice it, so the street fronts and the
 *  centre sightline keep their colour (tests/neon-scenery.test.js, *kit emissive*). */
const EMISSIVE: Record<NeonKit, number> = { city: 1.7, landmarks: 1.5 };
/** A piece with its own strength, on its own copy of the kit material (no draw added: a pool is one draw already).
 *  The sculpture's only lamp is its violet plinth rings (linear luminance 0.208): at the kit's 1.5 they sat at a third of
 *  the bloom threshold and the lap's finale read as a dark shape. 4.5 brings the rings to the bloom and trebles the
 *  violet they throw on the blades (baked in the atlas), well inside twice the threshold.
 *  The street screen is 58 m2 of lit texels where a tube is a line: at the kit's 1.7 its graphics (0.82) stood at 1.55x
 *  the threshold and a screen beside the car washed to white. 1.2 leaves them just over the bloom. */
// Harbor reference 10: illuminate only the crane's existing sodium/boom lens atlas.
const PIECE_EMISSIVE: Partial<Record<NeonPiece, number>> = { plaza_sculpture: 4.5, billboard_a: 1.2, harbour_gantry: 1.95 };
// Violet Plaza original frame 08 reads toward magenta rather than pale lilac.
// This balances the source plinth paint's luminance without changing bloom intensity or the underlying material.
const PLAZA_LAMP_TINT = new THREE.Color(1.10, .95, .89);
/** A far tower is left out when it would stand this close to another part of the loop (skyline-scenery.ts CLEAR). */
const CLEAR = 64, FAR_OFFSET = 100;

interface Pool { mesh: THREE.InstancedMesh; local: THREE.Matrix4 }
interface Bands { near: Pool; far: Pool | null }

/** Pools sized for the largest window; spare instances are parked far below the scene (never zero scale). */
function createKitPools(source: THREE.Object3D, kit: NeonKit) {
  source.updateMatrixWorld(true);
  const rootInverse = source.matrixWorld.clone().invert(), meshes: THREE.InstancedMesh[] = [], bands = new Map<NeonPiece, Bands>();
  const pool = (piece: NeonPiece, lod: number, capacity: number, band: string, mirrored: boolean): Pool => {
    const lodMesh = source.getObjectByName(`${piece}_lod${lod}`) as THREE.Mesh | undefined;
    if (!lodMesh?.isMesh) throw new Error(`neon-${kit}: missing mesh ${piece}_lod${lod}`);
    const mesh = new THREE.InstancedMesh(lodMesh.geometry, lodMesh.material, capacity);
    mesh.name = `${piece}:${band}`;
    mesh.frustumCulled = false; // instances span the whole window; the pool's bounds would be stale
    // Step 4: what glows beside the car shows in the wet road (the lights-only pass of wet-reflection.ts).
    if (mirrored) mesh.layers.enable(REFLECT_LAYER);
    for (let i = 0; i < capacity; i++) mesh.setMatrixAt(i, PARKED);
    // First WebGL allocation uploads the full array without removing ranges.
    // It already consumed every queued slot, so don't carry a stale prefix forward.
    mesh.instanceMatrix.onUpload(() => mesh.instanceMatrix.clearUpdateRanges());

    mesh.count = 0;
    meshes.push(mesh);
    return { mesh, local: rootInverse.clone().multiply(lodMesh.matrixWorld) };
  };
  for (const piece of Object.keys(NEON_PIECES) as NeonPiece[]) {
    const spec = NEON_PIECES[piece];
    if (spec.kit !== kit) continue;
    const nearChunks = Math.min(NEON_MAX_CHUNKS, 2 + spec.near), farChunks = spec.far ? NEON_MAX_CHUNKS - nearChunks : 0;
    bands.set(piece, { near: pool(piece, 0, spec.cap * nearChunks, 'near', spec.mirror), far: farChunks ? pool(piece, spec.lods - 1, spec.cap * farChunks, 'far', false) : null });
  }
  for (const { material } of meshes) (material as THREE.MeshStandardMaterial).emissiveIntensity = EMISSIVE[kit];
  const own: THREE.Material[] = [];
  const nativeSegment = bands.get('rail_segment');
  const underpass = nativeSegment && createNeonUnderpassWash(nativeSegment.near.mesh.material as THREE.MeshStandardMaterial);
  for (const [piece, pools] of bands) {
    const strength = PIECE_EMISSIVE[piece], shared = pools.near.mesh.material as THREE.MeshStandardMaterial;
    const material = piece === 'rail_segment' ? underpass?.material : piece === 'cherry_tree' ? createBlossomMaterial(shared) : strength ? Object.assign(shared.clone(), { emissiveIntensity: strength }) : null;
    if (!material) continue;
    if (piece === 'plaza_sculpture') material.emissive.multiply(PLAZA_LAMP_TINT);
    own.push(material);
    for (const band of [pools.near, pools.far]) if (band) band.mesh.material = material;
  }
  return {
    meshes, bands, underpass,
    /** Frees the instance buffers and the layer's own material copies, never the GLB's. */
    dispose(): void { for (const mesh of meshes) { mesh.removeFromParent(); mesh.dispose(); } for (const material of own) material.dispose(); },
  };
}

/** The land of the city sectors: a strip each side of the road from the far quay line round to the near one, and the
 *  harbour's container yard on the right of its straight, each with a wall down into the water along its outer edges
 *  and across both ends. One draw. */
function groundGeometry(route: ClassicRoad): THREE.BufferGeometry {
  const { inner, reach, y, depth, tile } = NEON_GROUND, STEP = 16, positions: number[] = [], uvs: number[] = [], index: number[] = [];
  // Planar UVs, one pavement tile per `tile` metres; a wall vertex is pushed one wall height along u so it is not a smear.
  const vertex = (x: number, z: number, wall: boolean): void => { positions.push(x, wall ? y - depth : y, z); uvs.push((x + (wall ? depth : 0)) / tile, z / tile); };
  /** `across`: offsets of one row; a repeated end offset is its wall foot. No land between a negative and a positive one. */
  const strip = (from: number, length: number, across: readonly number[]): void => {
    const n = across.length, first = positions.length / 3, rows = Math.ceil(length / STEP), wall = (k: number) => across[k] === across[k === 0 ? 1 : k - 1] && (k === 0 || k === n - 1);
    const lo = wall(0) ? 1 : 0, hi = wall(n - 1) ? n - 2 : n - 1;
    for (let row = 0; row <= rows; row++) {
      const lap = from + Math.min(length, row * STEP);
      across.forEach((offset, k) => { const [x, z] = route.point(lap, offset); vertex(x, z, wall(k)); });
      if (row) for (let k = 0; k < n - 1; k++) if (!(across[k]! < 0 && across[k + 1]! > 0)) { // wall, land, (the road), land, wall
        const a = first + (row - 1) * n + k, b = a + n;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    for (const row of [0, rows]) { // the quay across each end, under the bridge deck too
      const top = first + row * n, base = positions.length / 3;
      for (const k of [lo, hi]) vertex(positions[(top + k) * 3]!, positions[(top + k) * 3 + 2]!, true);
      index.push(top + lo, top + hi, base, base, top + hi, base + 1);
    }
  };
  strip(NEON_SHORE[1], NEON_LAP - NEON_SHORE[1] + NEON_SHORE[0], [-reach, -reach, -inner, inner, reach, reach]);
  strip(NEON_YARD[0], NEON_YARD[1] - NEON_YARD[0], [inner, reach, reach]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export function createNeonScenery(scene: THREE.Object3D) {
  const group = new THREE.Group();
  group.name = 'Neon Downtown kit';
  group.visible = false;
  scene.add(group);
  const kits: Partial<Record<NeonKit, ReturnType<typeof createKitPools>>> = {};
  // Bare dark paving until the asset host lays the look's KTX2 pavement set (`pave`), and when that set cannot load.
  const bare = new THREE.MeshStandardMaterial({ color: '#0d1118', roughness: .6, side: THREE.DoubleSide });
  const ground = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(new THREE.BufferGeometry(), bare);
  ground.name = 'Neon ground';
  ground.frustumCulled = false;
  group.add(ground);
  const transform = new THREE.Matrix4(), matrix = new THREE.Matrix4();
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), up = THREE.Object3D.DEFAULT_UP;
  let first = NaN, count = 0, placedSeed: number | undefined, placedRoute: ClassicRoad | undefined, stale = true;

  /** Composes `transform` for one placement; false when a far tower would stand on another part of the loop. */
  function stand(route: ClassicRoad, placement: NeonPlacement, distance: number): boolean {
    const tile = placement.span === undefined ? undefined : NEON_TILE[placement.piece];
    if (tile) { // from where the last tile ended to where the next begins, on the tile's own line
      const [ax, az] = route.point(distance - placement.span! / 2, placement.offset), [bx, bz] = route.point(distance + placement.span! / 2, placement.offset);
      const stretch = Math.hypot(bx - ax, bz - az) / tile.length;
      p.set((ax + bx) / 2, placement.y, (az + bz) / 2);
      q.setFromAxisAngle(up, placement.yaw - Math.atan2(bx - ax, az - bz));
      s.set(tile.axis === 'x' ? stretch : 1, 1, tile.axis === 'z' ? stretch : 1);
    } else {
      const [x, z] = route.point(distance, placement.offset);
      if (Math.abs(placement.offset) > FAR_OFFSET && route.offset(x, z, CLEAR) < CLEAR) return false;
      p.set(x, placement.y, z);
      q.setFromAxisAngle(up, placement.yaw - route.heading(distance));
      const baseScale = placement.scale ?? 1, footprint = baseScale * (placement.footprintScale ?? 1);
      s.set(footprint, baseScale, footprint);
    }
    transform.compose(p, q, s);
    return true;
  }

  function place(route: ClassicRoad, seed?: number): void {
    const underpass = kits.landmarks?.underpass;
    if (underpass) underpass.finite.value = Number(seed === undefined);
    for (const kit of Object.values(kits)) for (const mesh of kit.meshes) mesh.userData.used = 0;
    for (let chunk = first; chunk < first + count; chunk++) for (const placement of neonChunkPlan(chunk, seed)) {
      const spec = NEON_PIECES[placement.piece], bands = kits[spec.kit]?.bands.get(placement.piece), close = chunk - first - 1 <= spec.near;
      if (!bands || !close && !spec.far || !stand(route, placement, chunk * NEON_CHUNK_METRES + placement.along)) continue;
      const { mesh, local } = close ? bands.near : bands.far!;
      if (mesh.userData.used < mesh.instanceMatrix.count) mesh.setMatrixAt(mesh.userData.used++, matrix.multiplyMatrices(transform, local));
    }
    for (const kit of Object.values(kits)) for (const mesh of kit.meshes) {
      const used: number = mesh.userData.used;
      const written = Math.max(used, mesh.count) * 16;
      for (let i = used; i < mesh.count; i++) mesh.setMatrixAt(i, PARKED);
      mesh.count = used;
      if (!written) continue;
      // Preserve the union of any prior writes not consumed by WebGL yet.
      // Every write starts at zero and the still-unused backing slots are untouched.
      const attr = mesh.instanceMatrix, pending = attr.updateRanges[0];
      if (pending) pending.count = Math.max(pending.count, written);
      else attr.addUpdateRange(0, written);
      attr.needsUpdate = true;
    }
  }

  return {
    group,
    /** Draws a parsed kit GLB; the caller (the model cache handle) keeps ownership of its geometry and materials. */
    attachKit(kit: NeonKit, source: THREE.Object3D): void {
      kits[kit]?.dispose();
      const pools = kits[kit] = createKitPools(source, kit);
      for (const mesh of pools.meshes) group.add(mesh);
      stale = true;
    },
    detachKit(kit: NeonKit): void { kits[kit]?.dispose(); delete kits[kit]; },
    /** Puts the caller's pavement material on the land (the caller frees it); null brings the bare paving back. */
    pave(material: THREE.Material | null): void {
      if (material) { material.side = THREE.DoubleSide; material.name = 'neon_pavement'; } // the quay wall is seen from the water
      ground.material = material ?? bare;
    },
    /** Per frame. Low draws nothing: the caller keeps the procedural city there. */
    update(route: ClassicRoad, distance: number, quality: VfxQuality, seed?: number): void {
      const window = neonChunkWindow(distance, quality);
      group.visible = !!window;
      if (!window || !Number.isFinite(distance)) return;
      const [x, z] = route.point(distance);
      group.position.set(-x, 0, -z);
      if (route !== placedRoute) { ground.geometry.dispose(); ground.geometry = groundGeometry(route); }
      if (!stale && window.first === first && window.count === count && seed === placedSeed && route === placedRoute) return;
      first = window.first; count = window.count; placedSeed = seed; placedRoute = route; stale = false;
      place(route, seed);
    },
    hide(): void { group.visible = false; },
    dispose(): void {
      for (const kit of Object.values(kits)) kit.dispose();
      scene.remove(group);
      ground.geometry.dispose(); bare.dispose();
    },
  };
}
export type NeonScenery = ReturnType<typeof createNeonScenery>;
