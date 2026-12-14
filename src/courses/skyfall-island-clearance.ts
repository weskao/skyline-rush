import { SKYFALL_COURSE, getSkyfallEdgeLength, sampleSkyfallRoad } from './skyfall-archipelago.ts';

const SAMPLE_STEP = 12;
const CLEARANCE_BELOW_ROUTE = 8;
type RouteClearance = { edgeId: string; x: number; y: number; z: number; pad: number };
let routeClearance: RouteClearance[] | undefined;

/** Each island follows its local elevation unless it overlaps a lower route.
 * Swapping tiers or streaming an adjacent edge cannot let rock cut a lane.
 */
export function constrainSkyfallIslandY(x: number, y: number, z: number, radius: number, continuousWithEdge?: string): number {
  routeClearance ??= SKYFALL_COURSE.edges.flatMap(({id}) => {
    const length = getSkyfallEdgeLength(id);
    const segments = Math.ceil(length / SAMPLE_STEP);
    return Array.from({length: segments + 1}, (_, index) => {
      const frame = sampleSkyfallRoad(id, length * index / segments);
      // Include both safe shoulders, space between samples, and the flight corridor.
      return {edgeId:id,x:frame.point.x, y:frame.point.y - Math.abs(frame.right[1]) * frame.width/2,
        z:frame.point.z, pad:frame.width/2 + SAMPLE_STEP/2};
    });
  });
  let result = y;
  for (const sample of routeClearance) {
    if (sample.edgeId === continuousWithEdge) continue;
    const deltaY = sample.y - CLEARANCE_BELOW_ROUTE;
    if (deltaY >= result) continue;
    const limit = radius + sample.pad;
    if ((x-sample.x)**2 + (z-sample.z)**2 <= limit*limit) result = deltaY;
  }
  return result;
}
