import type { CourseGraph } from './course-graph.ts';
import { routeLength, sampleRoutePoint } from './course-route-frame.ts';

export interface CourseMapLine {
  edgeId: string;
  mode: 'ground' | 'flight';
  ground: boolean;
  points: { x: number; y: number }[];
}

/** Share one projection between static SVG edges and exact per-edge live markers. */
export function createCourseRouteProjection(graph: CourseGraph, count = 64) {
  const size = Number.isInteger(count) ? Math.max(2, Math.min(1000, count)) : 64;
  const lines = graph.edges.map(edge => {
    const length = routeLength(graph, edge.id);
    const points = Array.from({ length: size }, (_, i) => {
      const world = sampleRoutePoint(graph, edge.id, length * i / (size - 1));
      return { x: world[0], y: -world[2] };
    });
    return { edgeId: edge.id, mode: edge.mode, ground: edge.mode === 'ground', points };
  });
  const all = lines.flatMap(line => line.points);
  const xMin = Math.min(...all.map(p => p.x)), xMax = Math.max(...all.map(p => p.x));
  const yMin = Math.min(...all.map(p => p.y)), yMax = Math.max(...all.map(p => p.y));
  const xSize = Math.max(xMax - xMin, 1), ySize = Math.max(yMax - yMin, 1);
  const project = (p: { x: number; y: number }) => ({
    x: .08 + .84 * (p.x - xMin) / xSize,
    y: .08 + .84 * (p.y - yMin) / ySize,
  });
  return {
    lines: lines.map(line => ({ ...line, points: line.points.map(project) })),
    marker(edgeId: string, localS: number) {
      const point = sampleRoutePoint(graph, edgeId, localS);
      return project({ x: point[0], y: -point[2] });
    },
  };
}
/** Fit all graph choices into one map frame; samples share the real road's arc lengths. */
export function courseRouteOverview(graph: CourseGraph, count = 64): CourseMapLine[] {
  return createCourseRouteProjection(graph, count).lines;
}

// Minimap geometry is derived from a readonly graph. Reuse the default projection
// across Home, chooser and race maps; a replaced graph gets its own projection.
function createMinimapProjection(graph: CourseGraph) {
  const projection = createCourseRouteProjection(graph);
  const svgLines = projection.lines.map(({ edgeId, ground, points }) => ({
    edgeId, ground, points: points.map(p => `${(p.x * 100).toFixed(2)},${(p.y * 100).toFixed(2)}`).join(' '),
  }));
  return { ...projection, svgLines };
}

const minimapProjections = new WeakMap<CourseGraph, ReturnType<typeof createMinimapProjection>>();
export function getCourseMinimapProjection(graph: CourseGraph) {
  let projection = minimapProjections.get(graph);
  if (!projection) {
    projection = createMinimapProjection(graph);
    minimapProjections.set(graph, projection);
  }
  return projection;
}
