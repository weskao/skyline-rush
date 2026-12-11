import * as THREE from 'three';
import { seededRng } from './rng.ts';
import { legacyClassicRoad, type ClassicRoad } from './classic-road-routes.ts';
import { skylineMassing, SKYLINE_TRIM } from './skyline-building.ts';
export { SKYLINE_TRIM };
interface Building { x: number; d: number; w: number; h: number; wrap?: number; absolute?: number; endless?: boolean; route?: ClassicRoad }
type Put = (mesh: THREE.InstancedMesh, index: number, x: number, y: number, z: number, width: number, height: number, depth: number) => void;
const CLEAR = 64, PARKED = 1000; // metres a lap's skyline keeps from the road, and how far below the scene a plot waits

// Both modes reuse the same 160-building/2880-window GPU pool and materials. Each building adds SKYLINE_TRIM trim boxes
// (skyline-building.ts) to `trim` from instance `trimFrom` on (world.js: the bodies' own pool, one draw); without it the bodies stand alone.
export function updateSkyline(city: THREE.Group, buildings: THREE.InstancedMesh, windows: THREE.InstancedMesh,
  data: Building[], put: Put, distance: number, center: number, seed?: number, route?: ClassicRoad, trim?: THREE.InstancedMesh, trimFrom = 0): void {
  const endless = seed !== undefined, streamed = endless || !!route, road = route ?? legacyClassicRoad;
  const origin = streamed ? -road.point(Math.floor(distance / 500) * 500)[1] : 0;
  const first = Math.floor(distance / 15) - 12;
  city.position.set(streamed ? -center : -center * .6, 0, streamed ? -road.point(distance)[1] - origin : distance % 2200);
  data.forEach((b, i) => {
    const slot = first + ((i - first % data.length + data.length) % data.length);
    const wrap = streamed ? origin : b.d < distance % 2200 ? -2200 : 0;
    if (b.endless === endless && b.wrap === wrap && b.route === route && (!streamed || b.absolute === slot)) return;
    b.wrap = wrap; b.endless = endless; b.absolute = slot; b.route = route;
    let x = b.x, z = -b.d + wrap + 100, width = b.w, height = b.h, sink = 0, faceX = 0, faceZ = 1;
    let random = seededRng(0, 'skyline-massing:' + i);
    if (streamed) {
      random = seededRng(seed ?? 0, 'skyline-v1:' + slot);
      const [px, pz] = road.point(slot * 15), side = slot % 2 ? -1 : 1, reach = 110 + random() * 550;
      x = px + side * reach; z = pz + origin; width = 12 + random() * 24; height = 18 + random() * 145;
      if (road.lap) {
        // A lap comes back past its own skyline: plots sit beside the road, on whichever side is clear of all of it,
        // and light the face the driver meets. A plot with no clear side waits below the scene.
        const angle = road.heading(slot * 15), east = Math.sin(angle), north = Math.cos(angle);
        let [lx, lz] = road.point(slot * 15, side * reach);
        if (road.offset(lx, lz, CLEAR) < CLEAR) [lx, lz] = road.point(slot * 15, -side * reach);
        if (road.offset(lx, lz, CLEAR) < CLEAR) sink = PARKED;
        x = lx; z = lz + origin;
        if (Math.abs(east) > Math.abs(north)) { faceX = -Math.sign(east); faceZ = 0; } else faceZ = Math.sign(north);
      }
    }
    // The plot keeps its footprint (width along x, 16 m along z); the massing's street face turns to the lit face.
    const [body, ...parts] = skylineMassing(faceX ? 16 : width, height, faceX ? width : 16, random), ground = -6 - sink;
    put(buildings, i, x, ground + body!.y, z, width, body!.h, 16);
    if (trim) parts.forEach((p, k) => {
      if (faceX) put(trim, trimFrom + i * SKYLINE_TRIM + k, x + faceX * p.z, ground + p.y, z + p.x, p.d, p.h, p.w);
      else put(trim, trimFrom + i * SKYLINE_TRIM + k, x + p.x, ground + p.y, z + faceZ * p.z, p.w, p.h, p.d);
    });
    if (trim) trim.instanceMatrix.needsUpdate = true;
    for (let j = 0; j < 18; j++) {
      const across = j % 3 - 1, y = 3 + Math.floor(j / 3) * (height - 10) / 6 - sink;
      if (faceX) put(windows, i * 18 + j, x + faceX * (width / 2 + .05), y, z + across * 4.5, .05, 1.1, 1.6);
      else put(windows, i * 18 + j, x + across * width * .28, y, z + faceZ * 8.05, width * .1, 1.1, .05);
    }
    buildings.instanceMatrix.needsUpdate = windows.instanceMatrix.needsUpdate = true;
  });
}

/** Tints the shared skyline pool once: the bodies keep the track's glass colour (applyTrackSurfaceStyle sets it), the trim
 *  from instance `bodies` on reads as lighter concrete. Same material and draw; the instance colour is set at creation. */
export function shadeSkylinePool(pool: THREE.InstancedMesh, bodies: number): THREE.InstancedMesh {
  const shade = new THREE.Color();
  for (let i = 0; i < pool.count; i++) pool.setColorAt(i, shade.setScalar(i < bodies ? 1 : 2.1));
  return pool;
}
