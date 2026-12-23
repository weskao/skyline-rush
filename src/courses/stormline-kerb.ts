import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { STORMLINE_COURSE_GRAPH, stormlineRoadLength } from './stormline-course-graph.ts';
import type { Point3 } from './stormline-megacity.ts';
import type { RoadSampler } from './stormline-scenery.ts';

const MITRE = 48; // metres over which a street side slides back to its own stations
const ROUTE = STORMLINE_COURSE_GRAPH.groundRoute;
const WALLED = new Set(['downcity-s', 'hairpin-east', 'hairpin-west', 'north-arterial']);
export const hasStormlineDeckParapet = (edgeId: string) => WALLED.has(edgeId);
const widthOf = (id: string) => STORMLINE_COURSE_GRAPH.edges.find(edge => edge.id === id)!.width;

/** The kerb corner two joining streets share, and how far past (or before) this street's end it lies. */
function stormlineCorner(edgeId: string, side: number, end: boolean, sample: RoadSampler) {
  const at = ROUTE.indexOf(edgeId), next = at < 0 ? undefined : ROUTE[at + (end ? 1 : -1)];
  if (!next) return undefined;
  const here = sample(edgeId, end ? stormlineRoadLength(edgeId) : 0);
  const there = sample(next, end ? 0 : stormlineRoadLength(next));
  const point = new Vector3(...here.point), right = new Vector3(...here.right);
  if (point.distanceTo(new Vector3(...there.point)) > .01) return undefined;
  const out = new Vector3(...there.right).add(right).normalize();
  const wide = Math.max(widthOf(edgeId), widthOf(next)); // the asphalt of a narrower street flares out to it
  out.multiplyScalar(side * wide / 2 / out.dot(right));
  const shift = out.dot(new Vector3(...here.up).cross(right));
  return { point: point.add(out), flares: wide > widthOf(edgeId), walled: WALLED.has(next),
    shift: Math.abs(shift) < 1 ? 0 : shift }; // a shallow join has no corner to turn
}

/**
 * The kerb of one street side at station s; side 1 is the right. Its last metres slide to the corner both streets
 * share: no open wedge, no double asphalt. A wall keeps its own street's width up to the join, unless it runs on there.
 */
export function stormlineStreetEdge(edgeId: string, side: number, s: number, width: number, sample: RoadSampler,
  wall = false) {
  const length = stormlineRoadLength(edgeId);
  let station = s;
  for (const end of [false, true]) {
    const gone = end ? length - s : s;
    if (gone < MITRE) station += (stormlineCorner(edgeId, side, end, sample)?.shift ?? 0) * (1 - gone / MITRE);
  }
  const inside = Math.min(Math.max(station, 0), length), { point, right, up } = sample(edgeId, inside);
  const out = new Vector3(...right), forward = new Vector3(...up).cross(out), last = length - s < 1e-6;
  const corner = last || s < 1e-6 ? stormlineCorner(edgeId, side, last, sample) : undefined;
  // A wall that flares stops 6 cm short of the wider street's wall, inside the envelope of its own street.
  if (corner && wall && corner.flares && corner.walled) corner.point.addScaledVector(out, -.06 * side);
  return { right, up, station, point: corner && !(wall && corner.flares && !corner.walled) ? corner.point
    : new Vector3(...point).addScaledVector(forward, station - inside).addScaledVector(out, side * width / 2) };
}

/** The paired kerb lines at one height above the deck, right side first. Beside a deck parapet they stay in front of it. */
export function stormlineKerbLine(edgeId: string, from: number, to: number, steps: number, width: number,
  height: number, sample: RoadSampler, gridForward?: Point3): BufferGeometry {
  const coordinates: number[] = [], chords: number[] = [];
  const v = new Vector3(), axis = new Vector3(), wall = hasStormlineDeckParapet(edgeId);
  for (const side of [1, -1]) {
    const first = coordinates.length / 3;
    for (let i = 0; i <= steps; i++) {
      const { point, up } = stormlineStreetEdge(edgeId, side, from + (to - from) * i / steps, width, sample, wall);
      v.copy(point).addScaledVector(axis.set(...up), height);
      coordinates.push(v.x, v.y, v.z);
      if (i) chords.push(first + i - 1, first + i);
    }
    if (gridForward) { // the native street behind the starting grid
      const at = coordinates.length / 3;
      v.fromArray(coordinates, first * 3).addScaledVector(axis.set(...gridForward), -96);
      coordinates.push(v.x, v.y, v.z);
      chords.push(at, first);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(coordinates, 3));
  geometry.setIndex(chords);
  return geometry;
}
