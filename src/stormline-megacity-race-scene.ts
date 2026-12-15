import { extendGridStrip } from './grid-road-approach.ts';
import * as THREE from 'three';
import { skipHiddenMatrixWork } from './scene-matrix-culling.ts';
import { STORMLINE_TRACK, stormlineFrame } from './courses/stormline-megacity-race.ts';
import { stormlineRuntimeLength as edgeLength, PLAYABLE_COURSE_GRAPH as graph } from './courses/stormline-megacity-runtime-adapter.ts';
import { sampleStormlineRoad } from './courses/stormline-course-graph.ts';
import { createStormlineDistantLightning, stormlineLightningEnvelope } from './courses/stormline-lightning.ts';
import { createStormlineFloodway } from './courses/stormline-floodway.ts';
import { addStormlineShortcutSoffit } from './courses/stormline-shortcut-soffit.ts';
import { addStormlineRunoutRails } from './courses/stormline-runout-rails.ts';
import { createStormlineTerminalSkyline } from './courses/stormline-terminal-skyline.ts';
import { createStormlineChunk } from './courses/stormline-scenery.ts';
import { createStormlineSceneLattice } from './courses/stormline-scene-lattice.ts';
import { createStormlineLaneGuideBatch } from './courses/stormline-lane-guide-batch.ts';
import { SHORTCUT_HALF_WIDTH, SHORTCUT_TOLERANCE, shortcutPylons } from './game.js';
import { DECK_DEPTH } from './road-falls.ts';
import { createRoadRunout } from './road-runout.ts';

// Stormline Megacity RACE scene: the map's own streamable chunks (stormline-scenery.ts) along the raced ground
// route, built once from the same CourseGraph frame the simulation, cars and camera use, culled like Frostbite's
// race scene and translated by the race origin. Fork edges are raced as shortcut corridors over the safe edge,
// so only the ground route is drawn (no road where no car can drive).
const CHUNK = 300, VIEW_RADIUS = 1500, BEHIND = 300;

/** Deck top = corridor floor (altitude - tolerance), the slab the simulation treats as solid (`stepDeck`). */
function deckGeometry(from: number, to: number, x: number, top: number, closedEnds: boolean): THREE.BufferGeometry {
  const positions: number[] = [], indices: number[] = [], uv: number[] = [], rows = Math.max(1, Math.ceil((to - from) / 6));
  const across: number[] = [];
  const corners = [[-1, 0], [1, 0], [1, -DECK_DEPTH], [-1, -DECK_DEPTH]] as const;
  corners.forEach(([side, drop], k) => {
    const [nextSide, nextDrop] = corners[(k + 1) % corners.length], first = positions.length / 3;
    for (let i = 0; i <= rows; i++) {
      const station = Math.min(to, from + i * 6), f = stormlineFrame(station);
      const ends = [[x + side * SHORTCUT_HALF_WIDTH, top + drop], [x + nextSide * SHORTCUT_HALF_WIDTH, top + nextDrop]] as const;
      for (const [j, [o, lift]] of ends.entries()) {
        positions.push(f.point.x + f.right[0] * o + f.up[0] * lift, f.point.y + f.right[1] * o + f.up[1] * lift, f.point.z + f.right[2] * o + f.up[2] * lift);
        uv.push(station, k === 0 ? 4 : k === 2 ? j * 2 - 1 : 2 + j);
        across.push(k === 0 ? j * 255 : 0);
      }
    }
    for (let i = 0; i < rows; i++) { const p = first + i * 2; indices.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); }
  });
  if (closedEnds) {
    // Close the shell at its current endpoints, with separate end-face normals/UVs.
    // Deck top coordinates and the race corridor are deliberately untouched.
    for (const [end, station] of [from, to].entries()) {
      const first = positions.length / 3, f = stormlineFrame(station);
      for (const [side, drop] of corners) {
        const offset = x + side * SHORTCUT_HALF_WIDTH, lift = top + drop;
        positions.push(f.point.x + f.right[0] * offset + f.up[0] * lift,
          f.point.y + f.right[1] * offset + f.up[1] * lift,
          f.point.z + f.right[2] * offset + f.up[2] * lift);
        uv.push(station, drop === 0 ? 6 : 5);
        across.push(0);
      }
      const faces = end === 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
      for (const vertex of faces) indices.push(first + vertex);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('stormlineDeckAcross', new THREE.Uint8BufferAttribute(across, 1, true));
  g.setIndex(indices); g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}

export function createStormlineRaceScene(scene: THREE.Scene) {
  const group = new THREE.Group(); group.name = 'Stormline Megacity race'; group.visible = false;
  const chunks: { group: THREE.Object3D; x: number; z: number; radius: number }[] = [];
  const disposers: (() => void)[] = [];
  const yardLods: ((low: boolean) => void)[] = [];
  const flash = { value: 0 }, facadeEnabled = { value: 1 };
  const anchor = stormlineFrame(STORMLINE_TRACK.length - 265);
  const boltX = anchor.point.x - anchor.right[0] * 68;
  const boltZ = anchor.point.z - anchor.right[2] * 68;
  const bolt = skipHiddenMatrixWork(createStormlineDistantLightning(boltX, boltZ, anchor.right[0], anchor.right[2]));
  group.add(bolt);
  const floodway=createStormlineFloodway();
  group.add(floodway.mesh);
  let floodFrom=Infinity;
  let terminalSkyline: ReturnType<typeof createStormlineTerminalSkyline> | undefined;
  let createTerminalSkyline: (() => ReturnType<typeof createStormlineTerminalSkyline>) | undefined;
  const lattice=createStormlineSceneLattice();
  let offset = 0; // ground-route distance where this edge begins
  for (const edgeId of graph.groundRoute) {
    if(edgeId==='flood-street')floodFrom=offset;
    const length = edgeLength(edgeId);
    for (let from = 0; from < length; from += CHUNK) {
      const chunk = createStormlineChunk(edgeId, from, Math.min(length, from + CHUNK), sampleStormlineRoad, 'medium',
        edgeId === 'final-interchange' || edgeId === 'skyline-finish' ? flash : undefined, facadeEnabled, lattice, offset===0&&from===0?stormlineFrame(0).forward:undefined);
      if(offset===0&&from===0){
        const road=chunk.group.getObjectByName(`stormline:road:${edgeId}`);
        const { forward }=stormlineFrame(0);
        if(road instanceof THREE.Mesh)extendGridStrip(road.geometry,2,6,96,forward,forward[0]*.683-forward[2]*.731);
      }
      // Authored hazards are not colliders in the shared 1D engine: hide them so no car drives through a barrier.
      chunk.group.traverse(object => { if (object.name.startsWith('stormline:hazard:')) object.visible = false; });
      const c = stormlineFrame(offset + Math.min(length, from + CHUNK / 2)).point;
      chunks.push({ group: chunk.group, x: c.x, z: c.z, radius: CHUNK / 2 + 60 });
      disposers.push(() => chunk.dispose());
      if (chunk.group.userData.stormlineParapet || chunk.group.children.some(object => object.userData.substationFirstInstance !== undefined
        || object.userData.canopyFirstInstance !== undefined))
        yardLods.push(chunk.setSubstationLow);
      group.add(chunk.group);
      if (edgeId==='skyline-finish'&&from+CHUNK>=length) {
        const towers=chunk.group.getObjectByName('stormline:buildings:skyline-finish');
        if(towers instanceof THREE.InstancedMesh && towers.material instanceof THREE.MeshStandardMaterial){
          const edge=graph.edges.find(e=>e.id===edgeId)!;
          const material=towers.material, pose=sampleStormlineRoad(edgeId,length);
          createTerminalSkyline=()=>createStormlineTerminalSkyline(pose,edge.width,material);
        }
      }
    }
    offset += length;
  }
  const laneGuides = createStormlineLaneGuideBatch(chunks);
  if (laneGuides) group.add(laneGuides.mesh);
  // The road runs on past FINISH for the whole view (drawing only; rules/road-runout.md).
  const end = stormlineFrame(offset), last = graph.edges.find(e => e.id === graph.groundRoute.at(-1))!;
  const runout = createRoadRunout({ ...end, point: [end.point.x, end.point.y, end.point.z] },
    { width: last.width, length: VIEW_RADIUS, road: { color: 0x171d35, metalness: .28, roughness: .55 },
      rail: 0x39d6ed, mark: 0xb45beb, bed: 0x1b2541 });
  const rail = runout.group.getObjectByName('road-runout-rail');
  if (rail instanceof THREE.Mesh && rail.material instanceof THREE.MeshBasicMaterial)
    addStormlineRunoutRails(rail.material, VIEW_RADIUS, facadeEnabled);
  chunks.push({ group: runout.group, x: runout.centre.x, z: runout.centre.z, radius: VIEW_RADIUS / 2 });
  disposers.push(() => runout.dispose());
  group.add(runout.group);
  const materials = {
    deck: new THREE.MeshStandardMaterial({ color: '#1b2541', emissive: '#2cc9ea', emissiveIntensity: .25, metalness: .42, roughness: .5 }),
    pylon: new THREE.MeshStandardMaterial({ color: '#f4d8ff', emissive: '#d13ae1', emissiveIntensity: .9 }),
    ground: new THREE.MeshStandardMaterial({ color: '#080f24', roughness: .73, metalness: .06 }),
  };
  const soffitEnabled = { value: 1 };
  // Shortcut corridors exactly where the simulation tests them: decks on drive forks, pylons on every fork.
  const shortcuts = STORMLINE_TRACK.sections.filter(s => s.type === 'shortcut');
  const decks = shortcuts.filter(s => s.deck);
  const firstDeck = decks[0];
  if(firstDeck)addStormlineShortcutSoffit(materials.deck, soffitEnabled, [firstDeck.from, firstDeck.to]);
  for (const [i, s] of decks.entries()) {
    const deck = new THREE.Mesh(deckGeometry(s.from, s.to, s.x ?? 0, (s.altitude ?? 0) - SHORTCUT_TOLERANCE, i === 0), materials.deck);
    deck.name = 'shortcut-deck';
    const c = stormlineFrame((s.from + s.to) / 2).point;
    chunks.push({ group: deck, x: c.x, z: c.z, radius: (s.to - s.from) / 2 + 20 });
    group.add(deck);
  }
  const spots = shortcuts.flatMap(s => shortcutPylons(s));
  const pylons = new THREE.InstancedMesh(new THREE.BoxGeometry(.4, SHORTCUT_TOLERANCE * 2, .4), materials.pylon, spots.length);
  const dummy = new THREE.Object3D();
  spots.forEach((p, i) => {
    const f = stormlineFrame(p.distance);
    dummy.position.set(f.point.x + f.right[0] * p.x, f.point.y + p.altitude, f.point.z + f.right[2] * p.x);
    dummy.updateMatrix(); pylons.setMatrixAt(i, dummy.matrix);
  });
  pylons.name = 'shortcut-pylons';
  // Wet city floor under the whole route, just below the street (viaducts stand on their own pillars).
  const box = new THREE.Box3();
  for (let d = 0; d <= STORMLINE_TRACK.length; d += 50) { const p = stormlineFrame(d).point; box.expandByPoint(new THREE.Vector3(p.x, 0, p.z)); }
  box.expandByScalar(VIEW_RADIUS);
  const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(size.x, size.z).rotateX(-Math.PI / 2), materials.ground);
  ground.position.set(centre.x, -.25, centre.z); ground.name = 'city-floor';
  group.add(pylons, ground);
  for (const chunk of chunks) skipHiddenMatrixWork(chunk.group); // culled chunks + parked scene: no hidden matrix work
  scene.add(skipHiddenMatrixWork(group));

  let disposed = false, lowYards = false;
  const setLightning = (amount: number) => {
    flash.value = amount;
    bolt.visible = amount > 0;
    bolt.material.opacity = amount * .52;
  };
  return {
    group,
    update(distance: number, time = 0, reducedMotion = false, quality: 'low' | 'medium' | 'high' = 'medium'): void {
      if (disposed) return;
      const low = quality === 'low';
      soffitEnabled.value = low ? 0 : 1;
      if (low !== lowYards) {
        lowYards = low;
        facadeEnabled.value = low ? 0 : 1;
        // Under the street the broad substrate is rough, not a second mirror.
        // Preserve the original floor on Low and leave the wet driving lane unchanged.
        materials.ground.roughness = low ? .35 : .73;
        materials.ground.metalness = low ? .3 : .06;
        for (const apply of yardLods) apply(low);
      }
      const { point: p, forward: f } = stormlineFrame(distance);
      group.visible = true;
      group.position.set(-p.x, -p.y, -p.z);
      floodway.update(distance-floodFrom,time,reducedMotion,quality);
      const showTerminal=!low&&distance>=STORMLINE_TRACK.length-650&&distance<=STORMLINE_TRACK.length+690;
      // Low-only sessions never allocate or prewarm this geometry.
      if(showTerminal&&!terminalSkyline&&createTerminalSkyline){
        terminalSkyline=createTerminalSkyline();
        group.add(skipHiddenMatrixWork(terminalSkyline));
      }
      if(terminalSkyline)terminalSkyline.visible=showTerminal;
      const towardBolt = (boltX - p.x) * f[0] + (boltZ - p.z) * f[2];
      // Only the distant finale approach: never directly overhead, in a tunnel or behind the driver.
      setLightning(quality === 'high' && !reducedMotion && distance >= STORMLINE_TRACK.length - 1400
        && towardBolt > 260 && towardBolt < 1150 ? stormlineLightningEnvelope(time) : 0);
      for (const c of chunks) {
        const dx = c.x - p.x, dz = c.z - p.z;
        c.group.visible = Math.hypot(dx, dz) < VIEW_RADIUS + c.radius && dx * f[0] + dz * f[2] > -BEHIND - c.radius;
      }
      laneGuides?.refresh();
    },
    hide(): void { group.visible = false; setLightning(0); },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      setLightning(0); bolt.removeFromParent();
      bolt.geometry.dispose(); bolt.material.dispose();
      group.removeFromParent();
      disposers.forEach(dispose => dispose());
      lattice.disposeMarks();
      const geometries = new Set<THREE.BufferGeometry>();
      group.traverse(object => { if (object instanceof THREE.Mesh) geometries.add(object.geometry); });
      terminalSkyline?.dispose();
      geometries.forEach(g => g.dispose()); Object.values(materials).forEach(m => m.dispose());
    },
  };
}
