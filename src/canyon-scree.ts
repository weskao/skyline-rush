import * as THREE from 'three';
import type { ClassicRoad } from './classic-road-routes.ts';
import { putInstance } from './geometry.ts';
import { seededRng } from './rng.ts';

const FROM = 4142, STEP = 15, LEFT_END = 5100, RIGHT_END = 4980;
/** The metres between which the batch is drawn; the last stones are behind the car at the end. */
const SHOW_FROM = 3400, SHOW_TO = 5160;

/** Fallen blocks between the kerb and the foot of the two walls, thicker near the wall. */
export function canyonScree() {
  const random = seededRng(0, 'canyon-scree-v1');
  const stones: { metres: number; lane: number; width: number; height: number; length: number; yaw: number; pitch: number }[] = [];
  for (let i = 0; FROM + i * STEP < LEFT_END; i++) for (const side of [-1, 1] as const) {
    const metres = FROM + i * STEP + random() * 9;
    const spread = random() ** 1.7, size = random(), yaw = random() * Math.PI * 2, pitch = (random() - .5) * .3;
    if (side > 0 && metres >= RIGHT_END) continue;
    const lateral = side < 0 ? 42 - spread * 11 : 50 - spread * 18;
    // A block nearer the kerb must be taller to show over it.
    const height = Math.max(2.4 + size * size * 4.6, 12.6 - lateral * .3);
    const width = height * (.95 + size * .5);
    stones.push({ metres, lane: side * lateral, width, height, length: width * (.8 + random() * .5), yaw, pitch });
  }
  // Medium draws the first half: every other block of each side, so no stretch is left bare.
  const even = stones.filter((_, i) => i % 4 < 2);
  return [...even, ...stones.filter((_, i) => i % 4 >= 2)];
}

/** One still batch on the wall's own material and origin; it is a child of the wall mesh. */
export function createCanyonScree(wall: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material) {
  const stones = canyonScree();
  const mesh = new THREE.InstancedMesh(geometry, material, stones.length);
  mesh.name = 'Canyon fallen rock';
  mesh.visible = false;
  wall.add(mesh);
  let previous: ClassicRoad | undefined;
  /** Written once for all stones, so the bounding sphere holds for every quality. */
  function place(route: ClassicRoad, elevation: (s: number) => number): void {
    mesh.count = stones.length;
    for (const [i, { metres, lane, width, height, length, yaw, pitch }] of stones.entries()) {
      const [x, z] = route.point(metres, lane);
      putInstance(mesh, i, x, elevation(metres) - 7.3, z, width, height, length, yaw, pitch);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
  return {
    update(route: ClassicRoad, distance: number, quality: string): void {
      const elevation = route.elevation;
      mesh.visible = Boolean(elevation) && quality !== 'low' && distance > SHOW_FROM && distance < SHOW_TO;
      if (!mesh.visible) return;
      if (route !== previous) { previous = route; place(route, elevation!); }
      mesh.count = quality === 'medium' ? stones.length >> 1 : stones.length;
    },
    dispose(): void { mesh.removeFromParent(); geometry.dispose(); mesh.dispose(); },
  };
}
