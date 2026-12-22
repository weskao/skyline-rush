import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { stormlineRoadLength } from './stormline-course-graph.ts';
import type { Point3 } from './stormline-megacity.ts';
import type { RoadSampler } from './stormline-scenery.ts';

// At a sharp corner the inside kerbs of both streets would run on across each other's lanes.
// Metres left off at [start, end] of a street; side 1 is its right kerb. They end where the two kerbs meet.
const CORNERS: Record<string, readonly [number, number]> = {
  'night-start:1': [0, 4.75], 's-boulevard:1': [4.5, 0],
  's-boulevard:-1': [0, 7.25], 'flood-street:-1': [7.25, 0],
  'north-arterial:1': [0, 5.5], 'surface-loop:1': [5, 11.75],
  'downcity-s:1': [11.25, 0],
  'neon-avenue:1': [0, 19.75], 'ground-detour:1': [20.5, 0],
};
export function stormlineKerbStation(edgeId: string, side: number, s: number): number {
  const corner = CORNERS[`${edgeId}:${side}`];
  return corner ? Math.min(Math.max(s, corner[0]), stormlineRoadLength(edgeId) - corner[1]) : s;
}

/** The paired kerb lines at one height above the deck, right side first. */
export function stormlineKerbLine(edgeId: string, from: number, to: number, steps: number, width: number,
  height: number, sample: RoadSampler, gridForward?: Point3): BufferGeometry {
  const coordinates: number[] = [], chords: number[] = [];
  const v = new Vector3(), axis = new Vector3();
  for (const side of [1, -1]) {
    const first = coordinates.length / 3;
    for (let i = 0; i <= steps; i++) {
      const { point, right, up } = sample(edgeId, stormlineKerbStation(edgeId, side, from + (to - from) * i / steps));
      v.set(...point).addScaledVector(axis.set(...right), side * width / 2).addScaledVector(axis.set(...up), height);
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
