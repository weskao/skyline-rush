import type { CourseGraph } from '../course-graph.ts';
import { routeLength, type CourseRouteFrame } from '../course-route-frame.ts';

/** Maintain common geographical stationing across the main road and air shortcut. */
export function createDuneTerrainStations(graph: CourseGraph) {
  // Use the same geographical stationing for the material and the land
  // beneath it. The race odometer is shorter on the air shortcut.
  let groundDistance = 0;
  const groundStarts = new Map(graph.groundRoute.map(id => {
    const from = groundDistance;
    groundDistance += routeLength(graph, id);
    return [id, from] as const;
  }));
  const groundNodes = new Map<string, number>();
  for (const edge of graph.edges) {
    const start = groundStarts.get(edge.id);
    if (start !== undefined) {
      groundNodes.set(edge.from, start);
      groundNodes.set(edge.to, start + routeLength(graph, edge.id));
    }
  }
  // Keep the colour continuous on the dry-wash alternate between the
  // same entry and exit stakes; its own odometer is deliberately shorter.
  const shortcutStations = new Map<string, { start: number; scale: number }>();
  for (const edge of graph.edges) {
    if (groundStarts.has(edge.id)) continue;
    const start = groundNodes.get(edge.from), end = groundNodes.get(edge.to);
    if (start !== undefined && end !== undefined)
      shortcutStations.set(edge.id, { start, scale: (end - start) / routeLength(graph, edge.id) });
  }
  return {
    groundStarts,
    stationAt(frame?: Pick<CourseRouteFrame,'edgeId'|'localS'>) {
      const start = frame && groundStarts.get(frame.edgeId), cut = frame && shortcutStations.get(frame.edgeId);
      return !frame ? -Infinity : cut ? cut.start + cut.scale * frame.localS : (start ?? -Infinity) + frame.localS;
    },
  };
}
