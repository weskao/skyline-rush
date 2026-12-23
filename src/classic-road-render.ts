import { Color, MathUtils, MeshBasicMaterial, MeshStandardMaterial, type BufferGeometry, type InstancedMesh, type Mesh } from 'three';
import { setRoadRow } from './geometry.ts';
import { installCanyonCurbFace } from './canyon-curb-face.ts';
import { installCanyonFlightGuide } from './canyon-flight-guide.ts';
import type { ClassicRoad } from './classic-road-routes.ts';
import type { TrackConfig } from './game-types.ts';

type Put = (mesh: InstancedMesh, index: number, x: number, y: number, z: number,
  width: number, height: number, depth: number, yaw?: number, pitch?: number) => void;
type RoadOrigin = readonly [x: number, z: number, y: number];
type Section = TrackConfig['sections'][number];
interface RoadMeshes {
  road: Mesh<BufferGeometry>; laneLines: InstancedMesh; curbs: InstancedMesh; edgeLines: InstancedMesh;
  railLights: InstancedMesh; tunnelRoofs: InstancedMesh; tunnelWalls: InstancedMesh; shortcutDeck: InstancedMesh;
  surfaceMarks: InstancedMesh;
}

export const CLASSIC_ROAD_STEP = 12, CLASSIC_ROAD_HALF = 12;
export const CLASSIC_CURB = Object.freeze({ lateral: 12.4, centreY: .38, width: .55, height: .76 });
const STEP = CLASSIC_ROAD_STEP, ROAD_HALF = CLASSIC_ROAD_HALF;
const WHITE_PAINT = new Color(0xffffff), CANYON_CENTRE_PAINT = new Color('#eab24b');
const AURORA_FROST_EDGE = new Color('#b6c5cc'), AURORA_CENTRE_PAINT = new Color('#d4a854');
const CANYON_CENTRE_OFFSETS = [-.24, .24] as const;
/** Rows start 60 m behind the car: 3 m paint from 24 m behind to 120 m ahead, then 6 m while instances last. */
const canyonCentrePieces = (row: number) => row < 3 ? 1 : row < 15 ? 4 : 2;

/** Snap authored section boundaries once per build; roadside dressing shares the curb's exact rows. */
export function classicRoadBoundaries(sections: readonly Section[]): ReadonlyMap<number,number> {
  const snapped = new Map<number,number>();
  for (const { from, to } of sections) {
    snapped.set(Math.round(from / STEP) * STEP, from);
    snapped.set(Math.round(to / STEP) * STEP, to);
  }
  return snapped;
}

export function createClassicRoadRender(meshes: RoadMeshes, segments: number, put: Put, shortcutTolerance: number) {
  const { road, laneLines, curbs, edgeLines, railLights, tunnelRoofs, tunnelWalls, shortcutDeck, surfaceMarks } = meshes;
  const paintCanyonCurbs = curbs.material instanceof MeshStandardMaterial ? installCanyonCurbFace(curbs.material) : undefined;
  const guideMaterial=shortcutDeck.material;
  const paintFlightGuide=guideMaterial instanceof MeshBasicMaterial && guideMaterial.transparent && !guideMaterial.depthWrite
    ? installCanyonFlightGuide(guideMaterial) : undefined;
  const batch = Object.values(meshes), geometry = road.geometry, baseIndices = geometry.index!.array.slice();
  let activeRoute: ClassicRoad | undefined, activeTrack: string, activeSections: readonly Section[], activeTile: number, activeSparse: boolean;
  let activeIce = false, activeFineCentre = false;
  const edgePaint = edgeLines.material instanceof MeshBasicMaterial ? edgeLines.material.color : undefined;
  const legacyEdgePaint = edgePaint?.clone();
  const roofCue = Array.isArray(tunnelRoofs.material) ? undefined : tunnelRoofs.material;
  const legacyRoofOpacity = roofCue?.opacity ?? .4;
  // Allocate the shared paint attribute up front; changing maps updates colors, not the shader variant.
  laneLines.setColorAt(0, WHITE_PAINT);
  let lanePaint: 'white'|'canyon'|'aurora' = 'white';
  function setLanePaint(next: typeof lanePaint) {
    if (lanePaint === next) return false;
    lanePaint = next;
    laneLines.count = segments * (next === 'canyon' ? 2 : 3);
    // Canyon can use the whole pool for its split centre paint.
    for (let i = 0; i < segments * 3; i++)
      laneLines.setColorAt(i, next === 'canyon' ? CANYON_CENTRE_PAINT : next === 'aurora' && i % 3 === 1 ? AURORA_CENTRE_PAINT : WHITE_PAINT);
    laneLines.instanceColor!.needsUpdate = true;
    return true;
  }

  function strip(mesh: InstancedMesh, index: number, route: ClassicRoad, origin: RoadOrigin,
    start: number, end: number, lane: number, y: number, width: number, height: number, overlap = .15) {
    span(mesh, index, origin, route.point(start, lane), route.point(end, lane),
      route.elevation?.(start) ?? 0, route.elevation?.(end) ?? 0, y, width, height, overlap);
  }

  function span(mesh: InstancedMesh, index: number, origin: RoadOrigin, a: readonly number[], b: readonly number[],
    startY: number, endY: number, y: number, width: number, height: number, overlap: number) {
    const dx = b[0]! - a[0]!, dz = b[1]! - a[1]!, dy = endY - startY;
    put(mesh, index, (a[0]! + b[0]!) / 2 - origin[0], y + (startY + endY) / 2 - origin[2], (a[1]! + b[1]!) / 2 - origin[1],
      width, height, Math.hypot(dx, dy, dz) + overlap, -Math.atan2(dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
  }

  /** Canyon's double line. Fine paint bends every 3 m near the car, on the flat face of each 12 m road row. */
  function paintCanyonCentre(route: ClassicRoad, tile: number, sections: readonly Section[], fine: boolean) {
    const origin: RoadOrigin = [...route.point(tile), route.elevation?.(tile) ?? 0], first = tile - 5 * STEP;
    const boundaries = classicRoadBoundaries(sections);
    let used = 0, spare = fine ? segments : 0;
    for (let i = 0; i < segments; i++) {
      const at = first + i * STEP, from = boundaries.get(at) ?? at, to = boundaries.get(at + STEP) ?? at + STEP, mid = (from + to) / 2;
      const y = sections.find(s => mid >= s.from && mid < s.to)?.type === 'gap' ? -1000 : .018;
      const startY = route.elevation?.(from) ?? 0, rise = (route.elevation?.(to) ?? 0) - startY;
      const wanted = canyonCentrePieces(i), pieces = 2 * (wanted - 1) <= spare ? wanted : 1;
      spare -= 2 * (pieces - 1);
      for (const lane of CANYON_CENTRE_OFFSETS) {
        let a = route.point(from, lane);
        for (let k = 1; k <= pieces; k++) {
          const b = route.point(from + (to - from) * k / pieces, lane);
          span(laneLines, used++, origin, a, b, startY + rise * (k - 1) / pieces, startY + rise * k / pieces, y, .19, .02, .08);
          a = b;
        }
      }
    }
    laneLines.count = used;
    laneLines.instanceMatrix.needsUpdate = true;
  }

  function rebuild(route: ClassicRoad, tile: number, sections: readonly Section[], sparse: boolean, curved: boolean, opaqueIce: boolean) {
    const origin: RoadOrigin = [...route.point(tile), route.elevation?.(tile) ?? 0];
    const index = geometry.index!;
    const start = tile - 5 * STEP;
    const boundaries = classicRoadBoundaries(sections);
    const row = (i: number) => boundaries.get(start + i * STEP) ?? start + i * STEP;
    for (let i = 0; i <= segments; i++) {
      const d = row(i), next = row(i + 1);
      const [x, z] = route.point(d);
      setRoadRow(geometry, i, x - origin[0], z - origin[1], d, tile, ROAD_HALF, curved ? route.heading(d) : 0,
        (route.elevation?.(d) ?? 0) - origin[2], route.pitch?.(d) ?? 0);
      if (i === segments) break;
      const section = sections.find(s => (d + next) / 2 >= s.from && (d + next) / 2 < s.to);
      const gap = section?.type === 'gap';
      for (let j = 0; j < 6; j++) index.array[i * 6 + j] = gap ? 0 : baseIndices[i * 6 + j]!;
      // Keep boxed sections overlapped so the inside wall stays solid through a turn.
      if (tunnelRoofs.visible) {
        const tunnel = section?.type === 'tunnel';
        strip(tunnelRoofs, i, route, origin, d, next, 0, tunnel ? 4.25 : -1000, 24, .5, 1);
        if(tunnelWalls.visible)for (const side of [-1, 1]) strip(tunnelWalls, i * 2 + (side + 1) / 2, route, origin, d, next,
          side * 12.6, tunnel ? 2 : -1000, 1, 4, 1);
      }
      const deck = section?.type === 'shortcut' && (i % 2 === 0 || !sparse);
      strip(shortcutDeck, i, route, origin, d, next, deck ? section.x ?? 0 : 0,
        deck ? (section.altitude ?? 0) - shortcutTolerance : -1000, 6, .12);
      if (surfaceMarks.visible) {
        const uphill = section?.type === 'uphill', marked = uphill || !opaqueIce && section?.type === 'ice';
        strip(surfaceMarks, i, route, origin, d, uphill ? d + 3 : next, 0,
          marked ? .035 : -1000, uphill ? 1.2 : 23, .025);
      }
      if (lanePaint !== 'canyon') {
        for (let lane = 0; lane < 3; lane++) strip(laneLines, i * 3 + lane, route, origin, d, Math.min(d + 4.7, next),
          (lane - 1) * 5, gap ? -1000 : .018, .11, .02, 0);
      }
      for (const side of [-1, 1]) {
        const at = i * 2 + (side + 1) / 2;
        strip(curbs, at, route, origin, d, next, side * CLASSIC_CURB.lateral, gap ? -1000 : CLASSIC_CURB.centreY, CLASSIC_CURB.width, CLASSIC_CURB.height);
        strip(edgeLines, at, route, origin, d, next, side * 11.5, gap ? -1000 : .023, .12, .02);
        if (!opaqueIce) strip(railLights, at, route, origin, d, next, side * 12.1, gap ? -1000 : .68, .045, .04);
      }
    }
    geometry.attributes.position!.needsUpdate = geometry.attributes.normal!.needsUpdate = geometry.attributes.uv!.needsUpdate = index.needsUpdate = true;
    for (const mesh of [laneLines, curbs, edgeLines, railLights, shortcutDeck, surfaceMarks, tunnelRoofs, tunnelWalls]) {
      if (mesh.visible && (mesh !== laneLines || lanePaint !== 'canyon')) mesh.instanceMatrix.needsUpdate = true;
    }
  }

  return {
    update(track: string, route: ClassicRoad, distance: number, sections: readonly Section[], sparse: boolean, curved: boolean, atlasPaint = true, opaqueIce = false, visualAltitude = 0, curbArt = false) {
      paintFlightGuide?.(track === 'canyon' && atlasPaint && curbArt);
      const paintChanged = setLanePaint(atlasPaint && track === 'canyon' ? 'canyon' : opaqueIce ? 'aurora' : 'white');
      // The authored snow route has painted shoulders and isolated reflectors, not a continuous luminous rail.
      railLights.visible = !opaqueIce;
      if (activeIce !== opaqueIce && edgePaint && legacyEdgePaint)
        edgePaint.copy(opaqueIce ? AURORA_FROST_EDGE : legacyEdgePaint);
      // Keep the 4 m clearance cue, but only emphasize it as the visible car approaches it.
      if (roofCue?.transparent) roofCue.opacity = opaqueIce
        ? MathUtils.lerp(.12, legacyRoofOpacity, MathUtils.smoothstep(visualAltitude || 0, .55, 2.65))
        : legacyRoofOpacity;
      const tile = Math.floor(distance / STEP) * STEP;
      paintCanyonCurbs?.(track === 'canyon' && atlasPaint && curbArt, tile / STEP - 5);
      const fineCentre = lanePaint === 'canyon' && curbArt;
      const rebuildRoad = paintChanged || tile !== activeTile || track !== activeTrack || route !== activeRoute || sections !== activeSections || sparse !== activeSparse || opaqueIce !== activeIce;
      if (lanePaint === 'canyon' && (rebuildRoad || fineCentre !== activeFineCentre)) paintCanyonCentre(route, tile, sections, fineCentre);
      activeFineCentre = fineCentre;
      if (rebuildRoad) {
        rebuild(route, tile, sections, sparse, curved, opaqueIce);
        activeTile = tile; activeTrack = track; activeRoute = route; activeSections = sections; activeSparse = sparse;
        activeIce = opaqueIce;
      }
      const [x, z] = route.point(distance), [originX, originZ] = route.point(tile);
      const y = (route.elevation?.(tile) ?? 0) - (route.elevation?.(distance) ?? 0);
      for (const mesh of batch) mesh.position.set(originX - x, y, originZ - z);
    },
  };
}
