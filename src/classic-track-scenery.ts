import { createAuroraLakeRail } from './aurora-lake-rail.ts';
import { spruceGeometry, setAuroraFirProfile } from './aurora-fir-profile.ts';
import { auroraForestBand, auroraFirCompanions, AURORA_FIR_COMPANIONS, type AuroraFirCompanion } from './aurora-forest-bands.ts';
import { applyCanyonRockPatina, canyonRockDetail, setCanyonRoadsidePatina } from './canyon-rock-patina.ts';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { raceTrack } from './race-tracks.ts';
import { CLASSIC_CURB, CLASSIC_ROAD_STEP, classicRoadBoundaries } from './classic-road-render.ts';
import { CANYON_GAP, CANYON_LENGTH, profileLength } from './track-profile-road.ts';
import type { ClassicRoad } from './classic-road-routes.ts';
import type { VfxQuality } from './vfx-settings.ts';
import { createCanyonBridgeScenery } from './canyon-bridge-scenery.ts';
import { createCanyonRunoff } from './canyon-runoff.ts';
import { createCanyonFinishShelf } from './canyon-finish-shelf.ts';
import { createCanyonChevrons } from './canyon-chevrons.ts';
import { canyonCutAttitude, canyonEntryAt, canyonMesaAt } from './canyon-mesa-scenery.ts';
import type { CanyonBackdrop } from './canyon-ravine.ts';

// Thematic roadside meshes positioned outside the driveable corridor.
export const CLASSIC_SCENIC_TRACKS = ['neon', 'canyon', 'aurora'] as const;
type Theme = typeof CLASSIC_SCENIC_TRACKS[number];
const DENSITY: Record<VfxQuality, number> = { low: 8, medium: 16, high: 24 };
const TOTAL = DENSITY.high, STEP = 60, UP = new THREE.Vector3(0, 1, 0);
const LOCAL_RIGHT = new THREE.Vector3(1, 0, 0);
// Use the same curb dimensions and section boundary snaps as the drivable render.
const CURB_POST_SEAT = CLASSIC_CURB.height / 2 - .02;
const CANYON_CURB_ROWS = classicRoadBoundaries(raceTrack('canyon')?.sections ?? []);
const AURORA_SECTIONS = raceTrack('aurora')?.sections ?? [];
const AURORA_CURB_ROWS = classicRoadBoundaries(AURORA_SECTIONS);
const AURORA_CURB_END = profileLength('aurora') + 220, LAKESHORE_END = 1990;
type Mesh = THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
interface Kit {
  group: THREE.Group;
  meshes: [Mesh, Mesh, Mesh, Mesh];
  slots: number[];
  route?: ClassicRoad;
  previousQuality: VfxQuality | null;
  previousFirst: number | null;
  previousFinite?: boolean;
  companions?: number;
}
const THEMES: Record<Theme, { body: string; trim: string; accent: string; detail: string; name: string }> = {
  neon: { body: '#33475b', trim: '#6aa6c6', accent: '#80e9ff', detail: '#c98a5e', name: 'billboards' },
  canyon: { body: '#956b53', trim: '#c19d77', accent: '#e9b887', detail: '#d8d3c4', name: 'service vans' },
  aurora: { body: '#42665e', trim: '#bbcbd0', accent: '#e1f0f1', detail: '#59616b', name: 'spectator stands' },
};

// Layer boundaries share footprints, but not normals or color; narrow oxide seams
// read on the road-facing facets without floating plates or extra material passes.
function sandstoneGeometry(): THREE.BufferGeometry {
  const profile = [[0, 1], [.23, .92], [.27, .88], [.56, .81], [.61, .84], [1, .68]];
  const strata = ['#995434', '#653525', '#ad6746', '#7b402b', '#c07b52'];
  const ring = [[-.53,-.28], [-.31,-.5], [.49,-.32], [.45,.47], [-.49,.39]];
  const vertices: number[] = [], colors: number[] = [], indices: number[] = [];
  const point = (level: number, i: number): number[] => {
    const [height, width] = profile[level];
    const [x, z] = ring[i % ring.length];
    // Weathered corners drift independently up the slab. Keep the foot and
    // summit elevations intact so the three instanced bands stay seated.
    const drift = .03 * height * Math.sin(i * 1.94 + level * .71);
    const seam = .075 * height * (1 - height) * Math.sin(i * 1.63 + level * .44);
    return [x * width + height * .066 + drift, height - .5 + seam, z * width + height * .03 - drift * .6];
  };
  const add = (color: string, ...points: number[][]): number => {
    const first = vertices.length / 3;
    const { r, g, b } = new THREE.Color(color);
    for (const p of points) { vertices.push(...p); colors.push(r, g, b); }
    return first;
  };
  for (let level = 0; level < strata.length; level++) for (let i = 0; i < ring.length; i++) {
    const n = add(strata[level], point(level, i), point(level + 1, i),
      point(level + 1, i + 1), point(level, i + 1));
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const top = add('#d08f62', ...ring.map((_, i) => point(profile.length - 1, i)));
  for (let i = 1; i < ring.length - 1; i++) indices.push(top, top + i + 1, top + i);
  const result = new THREE.BufferGeometry();
  result.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  result.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  result.setIndex(indices);
  result.computeVertexNormals();
  return result;
}

function tintGeometry(geometry: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const { r, g, b } = new THREE.Color(hex), colors = [];
  for (let i = 0; i < geometry.getAttribute('position').count; i++) colors.push(r, g, b);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

function coloredBox(width: number, height: number, depth: number, x: number, y: number, z: number,
  hex: string): THREE.BufferGeometry {
  return tintGeometry(new THREE.BoxGeometry(width, height, depth).translate(x, y, z), hex);
}

function canyonShoulderGeometry(): THREE.BufferGeometry {
  // Two narrow beams imply folded steel; a compact amber cap identifies the upstream end.
  const parts = [
    coloredBox(.16, .21, 6.4, 0, .92, 0, '#a2957e'),
    coloredBox(.11, .12, 6.39, 0, .754, 0, '#72675b'),
    coloredBox(.19, .85, .20, 0, .425, -2.4, '#5c5146'),
    coloredBox(.19, .85, .20, 0, .425, 2.4, '#5c5146'),
    tintGeometry(new THREE.PlaneGeometry(.29, .30).translate(0, .9, 3.203), '#e6ac49'),
  ];
  const grateTriangleStart = parts.reduce((tris, part) => tris + part.index!.count / 3, 0);
  // Keep a continuous tray 3 mm above the concrete, with true lowered
  // channels between the iron bars. The shared profile uses the same 20
  // vertices as the old flat stripes and never cuts the driving surface.
  const foot = CLASSIC_CURB.height / 2 - CURB_POST_SEAT + .003;
  const bands = [-.38, -.22, -.08, .08, .22, .38];
  const iron = [new THREE.Color('#252422'), new THREE.Color('#777165')];
  const vertices: number[] = [], colors: number[] = [], uv: number[] = [], indices: number[] = [];
  for (let i = 0; i < bands.length - 1; i++) {
    const tier = i % 2, color = iron[tier]!;
    for (const z of [bands[i]!,bands[i+1]!]) for (const side of [-1,1]) {
      vertices.push(side*.22,foot+tier*.031,z);
      colors.push(color.r,color.g,color.b);
      uv.push((side+1)/2,(z+.38)/.76);
    }
  }
  for (let i=0; i+3<vertices.length/3; i+=2) indices.push(i,i+2,i+1,i+1,i+2,i+3);
  const grate = new THREE.BufferGeometry();
  grate.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  grate.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  grate.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  grate.setIndex(indices);
  grate.computeVertexNormals();
  parts.push(grate);
  const mesh = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  mesh.userData.grateTriangleStart = grateTriangleStart;
  mesh.name = 'Canyon reflective guardrail ends with slotted curb grate';
  return mesh;
}

function auroraDetailGeometry(): THREE.BufferGeometry {
  // The shallow exposed blue toe yields to brighter ploughed snow across the crest.
  // A closed curb underneath hides the exterior seams; no sheet crosses the asphalt.
  const crown = [[-3.8, 0, .41], [-2.7, .19, .88], [-1.25, .29, 1],
    [.5, .23, .93], [2.1, .32, .98], [3.8, 0, .4]];
  const section = [[-.24, 0], [-.16, .39], [.025, 1], [.15, .61], [.24, 0]];
  const shades = ['#667e92', '#96afc4', '#d4e4ef', '#b6ccdc', '#667e92'].map(hex => new THREE.Color(hex));
  const positions: number[] = [], colors: number[] = [], indices: number[] = [], uvs: number[] = [];
  crown.forEach(([z, rise, width], row) => section.forEach(([x, height], column) => {
    positions.push(x * width, rise * height, z);
    const { r, g, b } = shades[column]!;
    colors.push(r, g, b);
    uvs.push(column / (section.length - 1), row / (crown.length - 1));
    if (row > 0 && column > 0) {
      const a = (row - 1) * section.length + column - 1, b = a + section.length;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }));
  const snowbank = new THREE.BufferGeometry();
  snowbank.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  snowbank.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  snowbank.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  snowbank.setIndex(indices);
  snowbank.computeVertexNormals();

  const parts = [snowbank];
  for (const side of [-1, 1]) {
    const x = side * .085, z = side * 1.9;
    const post = new THREE.CylinderGeometry(.034, .044, .54, 4, 1, true).translate(x, .27, z);
    parts.push(tintGeometry(post, '#323943'));
    parts.push(coloredBox(.11, .11, .11, x, .555, z, '#edac52'));
  }
  const mesh = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  mesh.name = 'Aurora curb snowbank and ice toe';
  return mesh;
}

export function createClassicTrackScenery(scene: THREE.Scene, backdrop?: CanyonBackdrop) {
  const kits = {} as Record<Theme, Kit>;
  const canyonBridge = createCanyonBridgeScenery(scene,backdrop), runoff = createCanyonRunoff(scene), finishShelf = createCanyonFinishShelf(scene);
  const chevrons = createCanyonChevrons(scene);
  const groups = {} as Record<Theme, THREE.Group>;
  const position = new THREE.Vector3(), rotation = new THREE.Quaternion();
  const size = new THREE.Vector3(), matrix = new THREE.Matrix4();
  const tilt = new THREE.Quaternion(), curbUp = new THREE.Vector3();
  const compose = (mesh: Mesh, index: number, x: number, y: number, z: number,
    sx: number, sy: number, sz: number): void => {
    position.set(x, y, z); size.set(sx, sy, sz);
    matrix.compose(position, rotation, size);
    mesh.setMatrixAt(index, matrix);
  };
  const sandstone = { value: 0 };
  for (const id of CLASSIC_SCENIC_TRACKS) {
    const group = new THREE.Group();
    group.name = `Phase 4 ${id} roadside details`;
    group.visible = false;
    scene.add(group);
    groups[id] = group;
    const bodyGeometry = id === 'neon' ? new THREE.BoxGeometry(1, 1, 1)
      : id === 'canyon' ? sandstoneGeometry() : spruceGeometry(false);
    const trimGeometry = id === 'aurora' ? new THREE.CylinderGeometry(.18, .23, 1, 5)
      : id === 'canyon' ? bodyGeometry.clone().translate(0, 0, .36) : new THREE.BoxGeometry(1, 1, 1);
    const accentGeometry = id === 'aurora' ? spruceGeometry(true)
      : id === 'canyon' ? bodyGeometry.clone().translate(0, 0, -.37) : new THREE.BoxGeometry(1, 1, 1);
    const detailGeometry = id === 'aurora' ? auroraDetailGeometry()
      : id === 'canyon' ? canyonShoulderGeometry() : new THREE.BoxGeometry(1, 1, 1);
    const color = THEMES[id];
    const material = (hex: string, geometry: THREE.BufferGeometry) => new THREE.MeshStandardMaterial({
      color: geometry.hasAttribute('color') ? '#ffffff' : hex,
      vertexColors: geometry.hasAttribute('color'), roughness: id === 'neon' ? .78 : .94, metalness: id === 'neon' ? .06 : 0,
    });
    // Third instanced layer provides recognizable skyline signs, rock strata or snow tips
    // without per-prop draw calls, transparent surfaces or particles.
    if (id !== 'neon') for (const geometry of [bodyGeometry, trimGeometry, accentGeometry, detailGeometry]) {
      geometry.clearGroups(); // All four are single-material, also on the unmerged primitive layers.
    }
    const accent = material(color.accent, accentGeometry);
    if (id === 'neon') {
      accent.emissive.set('#4eb3dc');
      accent.emissiveIntensity = .4;
    }
    const trees = TOTAL + (id==='aurora' ? AURORA_FIR_COMPANIONS.length : 0);
    const meshes = [new THREE.InstancedMesh(bodyGeometry, material(color.body, bodyGeometry), trees),
      new THREE.InstancedMesh(trimGeometry, material(color.trim, trimGeometry), trees),
      new THREE.InstancedMesh(accentGeometry, accent, trees),
      // Fourth layer: human-scale roadside props (billboards, guardrail ends, marked snowbanks).
      new THREE.InstancedMesh(detailGeometry, material(color.detail, detailGeometry), TOTAL)] as [Mesh, Mesh, Mesh, Mesh];
    if (id === 'canyon') for (const rock of meshes.slice(0,3)) applyCanyonRockPatina(rock.material, sandstone);
    // Retain classic object names (including the former van and stand batches) for diagnostics.
    meshes[3].name = `${id} ${color.name}`;
    for (const mesh of meshes) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      group.add(mesh);
    }
    kits[id] = { group, meshes, slots: Array(TOTAL).fill(NaN), previousQuality: null, previousFirst: null };
  }
  const lakeRail=createAuroraLakeRail(scene);
  const place = (id: Theme, route: ClassicRoad, index: number, distance: number, finite: boolean, companion?: AuroraFirCompanion, detailCut=false): void => {
    const authored = id==='aurora' && finite && Boolean(route.elevation);
    // Authored firs outside the sampled lake/bend bands still belong to an absolute world station.
    const seed = authored ? Math.abs(Math.round(distance/STEP)) : index;
    const side = seed % 2 ? 1 : -1, lane = side * (49 + (seed * 11 % 33));
    const [x,z] = route.point(distance, lane);
    const [body, trim, accent, detail] = kits[id].meshes;
    const heightOffset = (route.elevation?.(distance) ?? 0) + (companion?.seat ?? 0);
    const placeMesh: typeof compose = (mesh, slot, x, y, z, width, height, depth) =>
      compose(mesh, slot, x, y + heightOffset, z, width, height, depth);
    // A lap turns through every bearing, so its props turn with the road. Open roads keep them square to the start.
    rotation.setFromAxisAngle(UP, route.lap || route.elevation ? -route.heading(distance) : 0);
    // Same sector, opposite kerb from the skyline body, still 30 m+ clear of the road.
    const [near, dz] = route.point(distance, -side * (38 + index % 4 * 3));
    if (id === 'neon') placeMesh(detail, index, near, 12, dz, .8, 7, 14);
    else if (id === 'canyon') {
      const start = CANYON_CURB_ROWS.get(distance) ?? distance;
      const end = CANYON_CURB_ROWS.get(distance + CLASSIC_ROAD_STEP) ?? distance + CLASSIC_ROAD_STEP;
      if (!route.elevation || start < 0 || end > CANYON_LENGTH
        || (start < CANYON_GAP.to && end > CANYON_GAP.from)) {
        // Inactive slots retain positive scale for valid instance normals.
        placeMesh(detail, index, near, -1000, dz, 1, 1, 1);
      } else {
        const sector = Math.floor(distance / STEP);
        const curvature = Math.sin(route.heading(end) - route.heading(start));
        const outside = Math.abs(curvature) > .002 ? -Math.sign(curvature) : (sector % 2 ? 1 : -1);
        const [ax, az] = route.point(start, outside * CLASSIC_CURB.lateral);
        const [bx, bz] = route.point(end, outside * CLASSIC_CURB.lateral);
        const dx = bx - ax, dz = bz - az;
        const y0 = route.elevation(start), y1 = route.elevation(end);
        const savedYaw = -route.heading(distance);
        rotation.setFromAxisAngle(UP, -Math.atan2(dx, -dz))
          .multiply(tilt.setFromAxisAngle(LOCAL_RIGHT, Math.atan2(y1 - y0, Math.hypot(dx, dz))));
        // The post bases overlap the .76 m high concrete cap by 2 cm and follow its own normal.
        curbUp.copy(UP).applyQuaternion(rotation).multiplyScalar(CURB_POST_SEAT);
        const hairpin = distance >= 5200 && distance < 7550;
        compose(detail, index, (ax + bx) / 2 + curbUp.x, (y0 + y1) / 2 + CLASSIC_CURB.centreY + curbUp.y,
          (az + bz) / 2 + curbUp.z, 1, 1, hairpin ? 1 : .76);
        rotation.setFromAxisAngle(UP, savedYaw);
      }
    } else if (!companion) {
      const start = AURORA_CURB_ROWS.get(distance) ?? distance;
      const end = AURORA_CURB_ROWS.get(distance + CLASSIC_ROAD_STEP) ?? distance + CLASSIC_ROAD_STEP;
      if (!route.elevation || start < 0 || end > AURORA_CURB_END
        || AURORA_SECTIONS.some(section => section.type === 'tunnel' && start < section.to && end > section.from)) {
        placeMesh(detail, index, near, -1000, dz, 1, 1, 1);
      } else {
        const lake = distance < LAKESHORE_END;
        const outside = lake ? 1 : (Math.floor(distance / STEP) % 2 ? 1 : -1);
        const [ax, az] = route.point(start, outside * CLASSIC_CURB.lateral);
        const [bx, bz] = route.point(end, outside * CLASSIC_CURB.lateral);
        const dx = bx - ax, dz = bz - az, y0 = route.elevation(start), y1 = route.elevation(end);
        rotation.setFromAxisAngle(UP, -Math.atan2(dx, -dz))
          .multiply(tilt.setFromAxisAngle(LOCAL_RIGHT, Math.atan2(y1 - y0, Math.hypot(dx, dz))));
        curbUp.copy(UP).applyQuaternion(rotation).multiplyScalar(CURB_POST_SEAT);
        compose(detail, index, (ax + bx) / 2 + curbUp.x, (y0 + y1) / 2 + CLASSIC_CURB.centreY + curbUp.y,
          (az + bz) / 2 + curbUp.z, 1, lake ? 1 : .82, lake ? 1 : .76);
        rotation.setFromAxisAngle(UP, -route.heading(distance));
      }
    }
    if (id === 'neon') {
      const height = 28 + index % 7 * 7;
      const width = 14 + index % 3 * 3;
      placeMesh(body, index, x, height / 2, z, width, height, 14);
      placeMesh(trim, index, x, height + .8, z, width + 1, 1.6, 15);
      // A thin illuminated fascia faces the driveable corridor.
      const [fx, fz] = route.lap ? route.point(distance, lane - side * (width / 2 + .3)) : [x - side * (width / 2 + .3), z];
      placeMesh(accent, index, fx, height * .63, fz, .35, height * .48, 5);
    } else if (id === 'canyon') {
      const dressing = route.elevation ? canyonMesaAt(distance) ?? canyonEntryAt(distance) : undefined;
      const rockLane = dressing?.offset ?? lane, rockSide = Math.sign(rockLane);
      const [bx,bz] = dressing ? route.point(distance,rockLane) : [x,z];
      const cut=detailCut&&route.elevation ? canyonCutAttitude(distance,rockLane) : undefined;
      const height = (dressing?.height ?? (21 + index % 5 * 6))*(cut?.crown??1), floor = dressing?.base ?? -1;
      const width = dressing?.width ?? (26 + index % 3 * 6), depth = dressing?.depth ?? 35;
      if(cut)rotation.setFromAxisAngle(UP,-route.heading(distance)+cut.yaw).multiply(tilt.setFromAxisAngle(LOCAL_RIGHT,cut.pitch));
      placeMesh(body, index, bx, height / 2 + floor, bz, width, height, depth);
      if(cut)rotation.setFromAxisAngle(UP,-route.heading(distance)-cut.yaw*.8);
      const [fx, fz] = route.point(distance, rockLane - rockSide * 5);
      placeMesh(trim, index, fx, height * .18 + floor, fz, width * .72, height * .36, depth * (26/35) * (cut?.toe??1));
      const [rx, rz] = route.point(distance, rockLane + rockSide * 8);
      placeMesh(accent, index, rx, height * .34 + floor, rz, width * .75, height * .68, depth * (29/35));
    } else {
      const forest=companion ?? auroraForestBand(distance, authored);
      if(authored) rotation.setFromAxisAngle(UP,-route.heading(distance)+Math.round(distance/STEP)*2.399963);
      const [tx,tz]=forest ? route.point(distance,forest.lane) : [x,z];
      const height=forest?.height ?? 18 + seed % 5 * 3.2;
      const canopyCenter=height * .46 + 2, crownRadius=forest?.radius ?? height * .21;
      const trunkHeight=forest?.trunkHeight ?? 7, trunkWidth=forest?.trunkWidth ?? 2.1;
      placeMesh(body,index,tx,canopyCenter,tz,crownRadius,height,crownRadius);
      placeMesh(trim,index,tx,trunkHeight/2-1.1,tz,trunkWidth,trunkHeight,trunkWidth);
      placeMesh(accent,index,tx,canopyCenter,tz,crownRadius,height,crownRadius);
    }
  };
  return {
    groups,
    update(trackId: string, route: ClassicRoad, distance: number, quality: VfxQuality, finite = true): void {
      for (const id of CLASSIC_SCENIC_TRACKS) groups[id].visible = id === trackId;
      if(trackId!=='aurora'||!Number.isFinite(distance))lakeRail.dispose();
      if (trackId !== 'canyon' || !Number.isFinite(distance)) { canyonBridge.hide(); runoff.hide(); finishShelf.hide(); }
      if (trackId !== 'canyon' || quality==='low' || !finite || !Number.isFinite(distance)) chevrons.dispose();
      if (!CLASSIC_SCENIC_TRACKS.some(id => id === trackId) || !Number.isFinite(distance)) return;
      const id = trackId as Theme, kit = kits[id];
      if (id==='canyon') setCanyonRoadsidePatina(kit.meshes,sandstone,
        finite && Boolean(route.elevation),kit.previousFinite===true && Boolean(kit.route?.elevation));
      const first = (Math.floor(distance / STEP) - 2) * STEP;
      const active = DENSITY[quality];
      if(id==='aurora' && (route!==kit.route || finite!==kit.previousFinite || quality!==kit.previousQuality))
        setAuroraFirProfile(kit.meshes[0],kit.meshes[2],finite && Boolean(route.elevation),quality!=='low');
      // The ring capacity must match the VISIBLE tier. Cycling all 24 slots
      // while drawing only 8 leaves low-tier players staring at empty gaps.
      const rebuild = route !== kit.route || kit.previousQuality !== quality
        || (id !== 'neon' && kit.previousFinite !== finite)
        || (kit.previousFirst !== null && first < kit.previousFirst);
      if(id==='aurora' && rebuild) {
        // Keep the stock low-quality and endless palette. Expose bark beneath authored snow crowns.
        const bark = finite && Boolean(route.elevation) && quality!=='low';
        kit.meshes[1].material.color.set(bark ? '#413932' : THEMES.aurora.trim);
      }
      let moved = rebuild;
      for (let i = 0; i < active; i++) {
        let d = rebuild ? first + i * STEP : kit.slots[i];
        if (d < first) d += Math.ceil((first - d) / (active * STEP)) * active * STEP;
        if (rebuild || d !== kit.slots[i]) { kit.slots[i] = d; place(id, route, i, d, finite, undefined, id==='canyon'&&finite&&quality!=='low'); moved = true; }
      }
      kit.route = route;
      kit.previousFirst = first;
      kit.previousFinite = finite;
      if (id==='aurora'&&moved) {
        const trees=finite&&route.elevation ? auroraFirCompanions(first,first+(active-1)*STEP,quality) : [];
        trees.forEach((tree,i)=>place(id,route,active+i,tree.station,finite,tree));
        kit.companions=trees.length;
      }
      for (const [layer,mesh] of kit.meshes.entries()) {
        mesh.count = active + (layer<3 ? kit.companions ?? 0 : 0);
        if (moved) mesh.instanceMatrix.needsUpdate = true;
      }
      kit.previousQuality = quality;
      const [x,z] = route.point(distance);
      kit.group.position.set(-x, -(route.elevation?.(distance) ?? 0), -z);
      if(id==='aurora')lakeRail.update(route,distance,quality,finite,kit.group.position);
      if (id === 'canyon') {
        sandstone.value = canyonRockDetail(quality);
        canyonBridge.update(route,distance,kit.group.position,finite ? quality : 'low');
        finishShelf.update(route,distance,kit.group.position);
        if(quality!=='low'&&finite)chevrons.update(route,distance,kit.group.position);
        if(quality==='low')runoff.hide();else runoff.update(route,distance,kit.group.position);
      }
    },
    hide(): void {
      for (const id of CLASSIC_SCENIC_TRACKS) groups[id].visible = false;
      canyonBridge.hide(); runoff.hide(); finishShelf.hide(); chevrons.dispose(); lakeRail.hide();
    },
    dispose(): void {
      canyonBridge.dispose(); runoff.dispose(); finishShelf.dispose(); chevrons.dispose(); lakeRail.dispose();
      for (const id of CLASSIC_SCENIC_TRACKS) {
        const kit = kits[id];
        scene.remove(kit.group);
        for (const mesh of kit.meshes) { mesh.geometry.dispose(); mesh.material.dispose(); }
      }
    },
  };
}
