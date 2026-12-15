import { extendGridStrip } from './grid-road-approach.ts';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { skipHiddenMatrixWork } from './scene-matrix-culling.ts';
import { VOLCANIC_ID, VOLCANIC_TRACK, volcanicFrame } from './courses/volcanic-crown-race.ts';
import { VOLCANIC_CROWN_RUNTIME as runtime, PLAYABLE_COURSE_GRAPH as graph } from './courses/volcanic-crown-runtime-adapter.ts';
import { VOLCANIC_CHUNK_METERS, createVolcanicCrownChunk } from './courses/volcanic-crown-scene.ts';
import { VOLCANIC_OBSTACLES } from './courses/volcanic-crown-obstacles.ts';
import { SHORTCUT_HALF_WIDTH, SHORTCUT_TOLERANCE, shortcutPylons } from './game.js';
import { DECK_DEPTH } from './road-falls.ts';
import { createRoadRunout } from './road-runout.ts';
import { dressVolcanicFinishBank } from './courses/volcanic-finish-bank.ts';
import { addVolcanicPylonLook } from './courses/volcanic-pylon-look.ts';
import { createVolcanicHeatMaterial } from './courses/volcanic-atmosphere-look.ts';
import type { VfxQuality } from './vfx-settings.ts';

// Authored Volcanic chunks follow the very same unrounded CourseGraph arc lengths that
// the shared 1D driver traverses. No extra renderer, camera or physics loop.
const VIEW_RADIUS = 1500, BEHIND = 300;
function bridge(from: number, to: number, lane: number, altitude: number): THREE.BufferGeometry {
  const positions: number[] = [], indices: number[] = [];
  const steps = Math.ceil((to - from) / 6), sides = [
    [-1, 0], [1, 0], [1, -DECK_DEPTH], [-1, -DECK_DEPTH],
  ] as const;
  for (let k = 0; k < sides.length; k++) {
    const [side, drop] = sides[k], [next, nextDrop] = sides[(k + 1) % sides.length], start = positions.length / 3;
    for (let i = 0; i <= steps; i++) {
      const f = volcanicFrame(from + (to - from) * i / steps);
      for (const [lateral, y] of [
        [lane + side * SHORTCUT_HALF_WIDTH, altitude + drop],
        [lane + next * SHORTCUT_HALF_WIDTH, altitude + nextDrop],
      ]) positions.push(
        f.point.x + f.right[0] * lateral + f.up[0] * y,
        f.point.y + f.right[1] * lateral + f.up[1] * y,
        f.point.z + f.right[2] * lateral + f.up[2] * y,
      );
    }
    for (let i = 0; i < steps; i++) {
      const p = start + i * 2;
      indices.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals(); geometry.computeBoundingSphere();
  return geometry;
}

export function createVolcanicCrownRaceScene(scene: THREE.Scene) {
  const group = new THREE.Group();
  group.name = 'Volcanic Crown race'; group.visible = false;
  const sharedHeatPlane = new THREE.PlaneGeometry(14,8);
  const sharedHeatMaterial = createVolcanicHeatMaterial();
  let disposed = false;
  const chunks: {
    group: THREE.Group; x: number; z: number; radius: number;
    update: ReturnType<typeof createVolcanicCrownChunk>['update']; dispose: () => void;
    decorativeHazards: THREE.Object3D[];
  }[] = [];
  const hazardNames = new Set(VOLCANIC_OBSTACLES.map(o => o.id));
  // Lighting sources are authored per chunk, but only the two nearest can affect the road:
  // each source reaches 95 m while chunks are 240 m long. Pool lights so shaders never
  // recompile as the 1,500 m culling window changes its number of visible chunks.
  const lavaSources: { distance: number; position: THREE.Vector3 }[] = [];
  let craterLight: THREE.PointLight | undefined;
  let offset = 0;
  for (const edgeId of graph.groundRoute) {
    const length = runtime.edgeLength(edgeId);
    const count = Math.ceil(length / VOLCANIC_CHUNK_METERS);
    for (let i = 0; i < count; i++) {
      const chunk = createVolcanicCrownChunk(edgeId, i, 'medium', false, sharedHeatPlane, sharedHeatMaterial);
      if(offset===0&&i===0){
        const { forward }=volcanicFrame(0);
        for(const name of ['physical-road','basalt-road-foundation','left-terrain','right-terrain']){
          const mesh=chunk.group.getObjectByName(name);
          if(mesh instanceof THREE.Mesh)extendGridStrip(mesh.geometry,2,6,96,forward,1/VOLCANIC_CHUNK_METERS);
        }
      }
      if (edgeId === 'ground-2' && i === count-1 && chunk.group.getObjectByName('volcanic-gallery-steam')) {
        // The exit vents can enter the camera before the old heat card would:
        // pack both already world-positioned banks to free the draw they reuse.
        const left = chunk.group.getObjectByName('left-terrain');
        const right = chunk.group.getObjectByName('right-terrain');
        if (left instanceof THREE.Mesh && right instanceof THREE.Mesh && left.material === right.material) {
          const packed = mergeGeometries([left.geometry, right.geometry]);
          if (packed) {
            left.geometry.dispose(); right.geometry.dispose();
            left.geometry = packed;
            right.removeFromParent();
          }
        }
      }
      const lava = chunk.group.getObjectByName('lava-reflection-light');
      if (lava instanceof THREE.PointLight) {
        lavaSources.push({ distance: offset + Math.min(length, (i + .5) * VOLCANIC_CHUNK_METERS),
          position: lava.position.clone() });
        lava.removeFromParent();
      }
      const crater = chunk.group.getObjectByName('crater-glow');
      if (crater instanceof THREE.PointLight) { crater.removeFromParent(); craterLight = crater; }
      // 1D runtime has no obstacle-contact adapter. Do not show non-colliding boulders.
      const decorativeHazards: THREE.Object3D[] = [];
      chunk.group.traverse(object => {
        if (hazardNames.has(object.name) || object.name.endsWith('-warning')) { object.visible = false; decorativeHazards.push(object); }
      });
      const c = volcanicFrame(offset + Math.min(length, (i + .5) * VOLCANIC_CHUNK_METERS)).point;
      chunks.push({ ...chunk, x: c.x, z: c.z, radius: VOLCANIC_CHUNK_METERS / 2 + 80, decorativeHazards });
      group.add(chunk.group);
    }
    offset += length;
  }
  // The road runs on past FINISH for the whole view (drawing only; rules/road-runout.md).
  const end = volcanicFrame(offset), last = graph.edges.find(e => e.id === graph.groundRoute.at(-1))!;
  const runout = createRoadRunout({ ...end, point: [end.point.x, end.point.y, end.point.z] },
    { width: last.width, length: VIEW_RADIUS, road: { color: '#342e32', roughness: .88, metalness: .07 },
      rail: '#ff8d4e', mark: '#d9c9b8', bed: '#1b1b20' });
  const bed=runout.group.getObjectByName('road-runout-bed');
  if(bed instanceof THREE.Mesh) dressVolcanicFinishBank(bed);
  chunks.push({ group: runout.group, x: runout.centre.x, z: runout.centre.z, radius: VIEW_RADIUS / 2,
    update() {}, dispose: runout.dispose, decorativeHazards: [] });
  group.add(runout.group);
  const lavaLights = Array.from({ length: 2 }, () => {
    const light = new THREE.PointLight('#ff743b', 0, 95, 2);
    light.name = 'pooled-lava-light'; group.add(light);
    return light;
  });
  const craterGlow = craterLight ?? new THREE.PointLight('#ff5b24', 0, 310, 2);
  craterGlow.name = 'pooled-crater-glow';
  group.add(craterGlow);
  const materials = {
    // The elevated shortcut crosses over an active ground lane. Its open-look surface
    // keeps the lower car visible while the edge beacons and deck still mark the upper route.
    deck: new THREE.MeshStandardMaterial({ color: '#54434a', roughness: .82, emissive: '#fb5a21',
      emissiveIntensity: .14, transparent: true, opacity: .38, depthWrite: false }),
    pylons: new THREE.MeshStandardMaterial({ color: '#ff8d4e', emissive: '#ff642b', emissiveIntensity: .65 }),
  };
  const extraGeometry: THREE.BufferGeometry[] = [sharedHeatPlane];
  for (const s of VOLCANIC_TRACK.sections.filter(section => section.type === 'shortcut' && section.deck)) {
    const geo = bridge(s.from, s.to, s.x ?? 0, (s.altitude ?? 0) - SHORTCUT_TOLERANCE);
    const mesh = new THREE.Mesh(geo, materials.deck);
    mesh.name = 'shortcut-deck'; group.add(mesh); extraGeometry.push(geo);
  }
  const spots = VOLCANIC_TRACK.sections.filter(s => s.type === 'shortcut').flatMap(s => shortcutPylons(s));
  const pylonGeometry = new THREE.BoxGeometry(.4, SHORTCUT_TOLERANCE * 2, .4);
  pylonGeometry.setAttribute('volcanicPylonStation',
    new THREE.InstancedBufferAttribute(Float32Array.from(spots, p=>p.distance),1));
  const updatePylonLook=addVolcanicPylonLook(materials.pylons, pylonGeometry.parameters.height);
  extraGeometry.push(pylonGeometry);
  const pylons = new THREE.InstancedMesh(pylonGeometry, materials.pylons, spots.length);
  const object = new THREE.Object3D();
  spots.forEach((p, i) => {
    const f = volcanicFrame(p.distance);
    object.position.set(f.point.x + f.right[0] * p.x, f.point.y + p.altitude, f.point.z + f.right[2] * p.x);
    object.updateMatrix(); pylons.setMatrixAt(i, object.matrix);
  });
  pylons.name = 'shortcut-pylons'; group.add(pylons);
  for (const chunk of chunks) skipHiddenMatrixWork(chunk.group); // culled chunks + parked scene: no hidden matrix work
  scene.add(skipHiddenMatrixWork(group));

  return {
    group,
    update(distance: number, time = 0, reducedMotion = false, quality: VfxQuality = 'medium'): void {
      updatePylonLook(distance,quality!=='low');
      const { point, forward } = volcanicFrame(distance);
      group.visible = true;
      group.position.set(-point.x, -point.y, -point.z);
      let lo = 0, hi = lavaSources.length;
      while (lo < hi) { const mid = (lo + hi) >> 1;
        if (lavaSources[mid].distance < distance) lo = mid + 1; else hi = mid; }
      for (let i = 0; i < lavaLights.length; i++) {
        const source = lavaSources[i === 0 ? lo - 1 : lo], light = lavaLights[i];
        if (!source || Math.abs(source.distance - distance) > 220) { light.intensity = 0; continue; }
        light.position.copy(source.position);
        light.intensity = 1.1 + (reducedMotion ? 0 : Math.sin(time * .9) * .14);
      }
      craterGlow.intensity = craterLight ? 3.2 : 0;
      for (const chunk of chunks) {
        const dx = chunk.x - point.x, dz = chunk.z - point.z;
        const visible = Math.hypot(dx, dz) < VIEW_RADIUS + chunk.radius &&
          dx * forward[0] + dz * forward[2] > -BEHIND - chunk.radius;
        chunk.group.visible = visible;
        if (visible) chunk.update(time, reducedMotion, quality !== 'low', quality);
        // The chunk updates obstacle visibility internally. Keep non-colliding hazards hidden.
        for (const hazard of chunk.decorativeHazards) hazard.visible = false;
      }
    },
    hide(): void { group.visible = false; },
    dispose(): void {
      if(disposed)return;
      disposed=true;
      group.removeFromParent();
      chunks.forEach(chunk => chunk.dispose());
      extraGeometry.forEach(g => g.dispose());
      sharedHeatMaterial.dispose();
      Object.values(materials).forEach(m => m.dispose());
    },
  };
}
