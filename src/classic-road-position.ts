import type { ClassicRoad } from './classic-road-routes.ts';

/**
 * Project an authored point relative to the rolling race origin.
 * The supplied route still owns the finite career/Ghost finish clamp.
 */
export function classicRoadPosition(route: ClassicRoad, station: number, lateral: number, height: number,
  origin: number, out = [0, 0, 0]): number[] {
  const [px, pz] = route.point(station, lateral), [ox, oz] = route.point(origin);
  out[0] = px - ox;
  out[1] = height + (route.elevation?.(station) ?? 0) - (route.elevation?.(origin) ?? 0);
  out[2] = pz - oz;
  return out;
}
