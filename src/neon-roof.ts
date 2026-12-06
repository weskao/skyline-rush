// The opening railway is solid: inside, the ordinary tunnel ceiling (game.js roofHit); on top, the 7.2 m roof
// between two rail bridges (rail_portal, pivots 698 and 902), each a 9.24 m deck behind a railing that tops out
// at 10.6 m. Under the railing every bridge face is a wall; above it the normal 12 m flight maximum applies.
// Fallback meshes draw the roof at 4.5 m. Physics is independent of graphics quality or asset readiness.
import { TOKYO_RAIL, TOKYO_TRAIN } from './tokyo-layout.ts';

export const NEON_ROOF_HEIGHT = 7.2;
const FROM = 690, TO = 910, MAX_FLIGHT = 12;
const REST = .05, INSIDE_TOP = 4 - 1.2; // TUNNEL_CEILING - CAR_HEIGHT; not imported, game.js imports this module
// One row per drivable roof (.claude/rules/drivable-structures.md). `height` is the surface between the inner
// faces, `deck` the surface outside them; a face is a wall between the tunnel ceiling and `railingTop`.
// Neon: girder faces at pivot ± 7.8 m. Tokyo: the rail viaduct's fascia is its only face and the far end is
// open, so a car drives off it and falls to the road. Tokyo's deck exists on the authored course only: Endless
// streams other sections over those metres.
// `under` (a bridge over the open road, tokyo-rail-bridge.ts): the highest a car beneath it rides; its faces are walls
// from there up. Such rows come with the race (`race.roofs`, sorted by `from`), not from this table.
export type Roof = {
  from: number; to: number; height: number; deck: number; railingTop: number;
  innerFrom: number; innerTo: number; faces: readonly number[]; finiteOnly?: true; under?: number;
};
const ROOFS: Record<string, Roof> = {
  neon: { from: FROM, to: TO, height: NEON_ROOF_HEIGHT, deck: 9.24, railingTop: 10.6, innerFrom: 705.8, innerTo: 894.2, faces: [FROM, 705.8, 894.2, TO] },
  tokyo: {
    from: TOKYO_RAIL.from, to: TOKYO_RAIL.to, height: TOKYO_TRAIN.height, deck: TOKYO_TRAIN.height, railingTop: TOKYO_TRAIN.height,
    innerFrom: TOKYO_RAIL.from, innerTo: TOKYO_RAIL.to, faces: [TOKYO_RAIL.from], finiteOnly: true,
  },
};
type RoofRace = { trackId: string; endless?: unknown; roofs?: readonly Roof[] };
type RoofCar = { distance: number; altitude: number; verticalSpeed: number };
const roofOf = (race: RoofRace) => { const roof = ROOFS[race.trackId]; return roof && !(roof.finiteOnly && race.endless) ? roof : undefined; };
function roofAt(race: RoofRace, distance: number): Roof | undefined {
  const roof = roofOf(race);
  if (roof && distance >= roof.from && distance < roof.to) return roof;
  if (race.roofs) for (const row of race.roofs) { if (row.from > distance) break; if (distance < row.to) return row; }
  return undefined;
}
const surface = (roof: Roof, distance: number) => distance >= roof.innerFrom && distance < roof.innerTo ? roof.height : roof.deck;

// Over the roof (or rising past it at the portal), so the tunnel's ceiling does not apply.
export function overNeonRoof(race: RoofRace, car: Pick<RoofCar, 'distance' | 'altitude'>, previousAltitude: number): boolean {
  const roof = roofAt(race, car.distance);
  return !!roof && Math.max(previousAltitude, car.altitude) >= roof.height;
}

export function onNeonRoof(race: RoofRace, car: Pick<RoofCar, 'distance' | 'altitude'>): boolean {
  const roof = roofAt(race, car.distance);
  return !!roof && car.altitude === surface(roof, car.distance);
}

// Leave descent speed intact until the normal touchdown event consumes it.
export function supportNeonRoof(race: RoofRace, car: RoofCar, previousAltitude: number): boolean {
  const roof = roofAt(race, car.distance);
  if (!roof) return false;
  const top = surface(roof, car.distance);
  if (roof.under !== undefined && previousAltitude <= roof.under && car.altitude > roof.under) { // rising under a bridge
    car.altitude = roof.under; car.verticalSpeed = Math.min(0, car.verticalSpeed);
    return false;
  }
  if (previousAltitude < top || car.altitude > top || car.verticalSpeed > 0) return false;
  car.altitude = top;
  return true;
}

// A bridge face between the tunnel ceiling and the railing top stops the car at the face. True only on
// arrival: a car resting against the face (throttle held) is held there without another hit. Its speed
// stays at most the FLY thrust minimum (game.js: speed >= 18), so it can still climb out over the railing.
const HELD_SPEED = 18;
function faceMet(roof: Roof | undefined, car: Pick<RoofCar, 'distance' | 'altitude'>, previousDistance: number) {
  if (!roof || car.altitude <= (roof.under ?? INSIDE_TOP) || car.altitude >= roof.railingTop) return undefined;
  for (const face of roof.faces) if (previousDistance < face && car.distance >= face) return face;
  return undefined;
}
export function blockNeonPortal(race: RoofRace, car: Pick<RoofCar, 'distance' | 'altitude'> & { speed: number }, previousDistance: number): boolean {
  let face = faceMet(roofOf(race), car, previousDistance);
  if (face === undefined && race.roofs) for (const roof of race.roofs) {
    if (roof.from > car.distance || face !== undefined) break;
    face = faceMet(roof, car, previousDistance);
  }
  if (face === undefined) return false;
  car.distance = face - REST;
  if (previousDistance !== face - REST) return true;
  car.speed = Math.min(car.speed, HELD_SPEED);
  return false;
}

// Render-only: the fallback roof sits at 4.5 m, so blend the car down to it near the roof; the detailed
// meshes match physics and draw the true altitude. The ground and 12 m flight maximum stay fixed.
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
export function neonRoofVisualAltitude(distance: number, altitude: number, procedural: boolean): number {
  // A car inside (at or under the tunnel ceiling) is drawn at its true altitude on every tier.
  if (!procedural || altitude <= INSIDE_TOP || altitude >= MAX_FLIGHT || distance < FROM - 8 || distance >= TO + 8) return altitude;
  const edge = Math.min(clamp01((distance - FROM + 8) / 8), clamp01((TO + 8 - distance) / 8));
  const weight = altitude <= NEON_ROOF_HEIGHT ? (altitude - INSIDE_TOP) / (NEON_ROOF_HEIGHT - INSIDE_TOP)
    : (MAX_FLIGHT - altitude) / (MAX_FLIGHT - NEON_ROOF_HEIGHT);
  return altitude + (4.5 - NEON_ROOF_HEIGHT) * edge * weight;
}
