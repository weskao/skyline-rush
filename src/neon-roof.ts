// The opening railway is solid: inside, the ordinary tunnel ceiling (game.js roofHit); on top, the 7.2 m roof
// between two rail bridges (rail_portal, pivots 698 and 902), each a 9.24 m deck behind a railing that tops out
// at 10.6 m. Under the railing every bridge face is a wall; above it the normal 12 m flight maximum applies.
// Fallback meshes draw the roof at 4.5 m. Physics is independent of graphics quality or asset readiness.
import { TOKYO_RAIL, TOKYO_RUN_ON, TOKYO_RUN_ON_SOLID, TOKYO_TRAIN, tokyoRunOnCentre } from './tokyo-layout.ts';
import { CAR_HALF_WIDTH, solidSlab, type DeckResetAnchor } from './road-falls.ts';
import { PLAYER_CONTACT_SIZE } from './vehicle-contact-size.js';
import type { TrackSection } from './game-types.ts';

export const NEON_ROOF_HEIGHT = 7.2;
const FROM = 690, TO = 910, MAX_FLIGHT = 12;
const CAR_HEIGHT = 1.2, REST = .05, INSIDE_TOP = 4 - CAR_HEIGHT; // game.js CAR_HEIGHT, TUNNEL_CEILING; not imported, game.js imports this module
// One row per drivable roof (.claude/rules/drivable-structures.md). `height` is the surface between the inner
// faces, `deck` the surface outside them; a face is a wall between the tunnel ceiling and `railingTop`.
// Neon: girder faces at pivot ± 7.8 m. Tokyo: the rail viaduct's fascia is its only face and the far end is
// open, so a car drives off it and falls to the road. Tokyo's deck exists on the authored course only: Endless
// streams other sections over those metres.
// `under` (a bridge over the open road, tokyo-rail-bridge.ts): the highest a car beneath it rides; its faces are walls
// from there up. Such rows come with the race (`race.roofs`, sorted by `from`), not from this table.
// `band`: the structure runs on past [from, to) as a slab of `depth` under the deck surface, |x - centre(distance)|
// < halfWidth (car margin included), within [band.from, band.to). Tokyo: the run-on viaduct along the curving line,
// solid where a car can reach it (TOKYO_RUN_ON_SOLID). The fascia at 4880 stays a face outside the band; inside it
// only the deck top (which clears it) or the road under the girder can meet it.
type Band = { from: number; to: number; centre: (distance: number) => number; halfWidth: number; depth: number };
export type Roof = {
  from: number; to: number; height: number; deck: number; railingTop: number;
  innerFrom: number; innerTo: number; faces: readonly number[]; finiteOnly?: true; under?: number; band?: Band;
  /** The Tokyo shortcut this row lies over; without it, the main road. */ branch?: string;
};
const ROOFS: Record<string, Roof> = {
  neon: { from: FROM, to: TO, height: NEON_ROOF_HEIGHT, deck: 9.24, railingTop: 10.6, innerFrom: 705.8, innerTo: 894.2, faces: [FROM, 705.8, 894.2, TO] },
  tokyo: {
    from: TOKYO_RAIL.from, to: TOKYO_RAIL.to, height: TOKYO_TRAIN.height, deck: TOKYO_TRAIN.height, railingTop: TOKYO_TRAIN.height,
    innerFrom: TOKYO_RAIL.from, innerTo: TOKYO_RAIL.to, faces: [TOKYO_RAIL.from], finiteOnly: true,
    band: { ...TOKYO_RUN_ON_SOLID, centre: tokyoRunOnCentre, halfWidth: TOKYO_RUN_ON.halfWidth + CAR_HALF_WIDTH, depth: TOKYO_RUN_ON.depth },
  },
};
type RoofRace = { trackId: string; endless?: unknown; roofs?: readonly Roof[] };
type RoofCar = { distance: number; x: number; altitude: number; verticalSpeed: number; tokyoShortcut?: string };
const roofOf = (race: RoofRace) => { const roof = ROOFS[race.trackId]; return roof && !(roof.finiteOnly && race.endless) ? roof : undefined; };
// The main span whatever x is; the band only for a car (x given) inside it.
function roofAt(race: RoofRace, distance: number, x?: number, branch?: string): Roof | undefined {
  const roof = roofOf(race);
  if (roof && distance >= roof.from && distance < roof.to) return roof;
  const band = roof?.band;
  if (band && x !== undefined && distance >= band.from && distance < band.to && Math.abs(x - band.centre(distance)) < band.halfWidth) return roof;
  if (race.roofs) for (const row of race.roofs) { if (row.from > distance) break; if (distance < row.to && row.branch === branch) return row; }
  return undefined;
}
/** Authored roof identity for the Tokyo reset solver; no changes to road/roof physics. */
export const tokyoRecoveryRoofAt = (race:RoofRace, distance:number, x:number) =>
  race.trackId==='tokyo'&&!race.endless ? roofAt(race,distance,x) : undefined;
const surface = (roof: Roof, distance: number) => distance >= roof.innerFrom && distance < roof.innerTo ? roof.height : roof.deck;

/** Manual/impact reset on the actual Neon tunnel surface; do not move a car to another roof span. */
export function neonRoofResetAnchor(race: RoofRace, car: RoofCar, halfWidth: number, ceiling: number): DeckResetAnchor | undefined {
  if(race.trackId!=='neon')return;
  const {distance,x,altitude}=car, roof=roofAt(race,distance,x);
  if(!roof)return;
  const height=surface(roof,distance),upper=altitude===height;
  if(!upper&&altitude!==0)return;
  let {from,to}=roof;
  if(upper){
    if(distance<roof.innerFrom)to=roof.innerFrom;
    else if(distance<roof.innerTo){from=roof.innerFrom;to=roof.innerTo;}
    else from=roof.innerTo;
  }
  return {distance,x,from,to,center:0,height,upper,halfWidth,underside:ceiling};
}


// Over the roof (or rising past it at the portal), so the tunnel's ceiling does not apply.
export function overNeonRoof(race: RoofRace, car: Pick<RoofCar, 'distance' | 'altitude'>, previousAltitude: number): boolean {
  const roof = roofAt(race, car.distance);
  return !!roof && Math.max(previousAltitude, car.altitude) >= roof.height;
}

export function onNeonRoof(race: RoofRace, car: Pick<RoofCar, 'distance' | 'x' | 'altitude' | 'tokyoShortcut'>): boolean {
  const roof = roofAt(race, car.distance, car.x, car.tokyoShortcut);
  return !!roof && car.altitude === surface(roof, car.distance);
}

// Leave descent speed intact until the normal touchdown event consumes it. On the band, a car that is not landing
// never sits inside the slab: from below it stops at the underside, from a side it goes over or under (solidSlab).
export function supportNeonRoof(race: RoofRace, car: RoofCar, previousAltitude: number): boolean {
  const roof = roofAt(race, car.distance, car.x, car.tokyoShortcut);
  if (!roof) return false;
  const top = surface(roof, car.distance);
  if (roof.under !== undefined && previousAltitude <= roof.under && car.altitude > roof.under) { // rising under a bridge
    car.altitude = roof.under; car.verticalSpeed = Math.min(0, car.verticalSpeed);
    return false;
  }
  if (previousAltitude >= top && car.altitude <= top && car.verticalSpeed <= 0) { car.altitude = top; return true; }
  if (roof.band && (car.distance < roof.from || car.distance >= roof.to)) solidSlab(car, top, top - roof.band.depth, previousAltitude, CAR_HEIGHT);
  return false;
}

// A rival's hop is a scripted height (race-rivals.js). It eases under a tunnel ceiling or a bridge before the face and
// back up behind it, so a rival is never inside the roof and never drops in one step.
const HOP_EASE = .12, HOP_CLEAR = 3; // metres of height per metre of road; road kept clear either side of the roof
const easedUnder = (distance: number, from: number, to: number, top: number) =>
  top + HOP_EASE * Math.max(0, from - HOP_CLEAR - distance, distance - to - HOP_CLEAR);
/** The highest a rival may hop at this distance. */
export function rivalHopCeiling(race: RoofRace & { sections: readonly TrackSection[] }, distance: number, branch?: string): number {
  let ceiling = MAX_FLIGHT;
  if (!branch) for (const s of race.sections) if (s.type === 'tunnel')
    ceiling = Math.min(ceiling, easedUnder(distance, s.from, s.to, s.ceiling === undefined ? INSIDE_TOP : s.ceiling - CAR_HEIGHT));
  if (race.roofs) for (const r of race.roofs) if (r.under !== undefined && r.branch === branch) ceiling = Math.min(ceiling, easedUnder(distance, r.from, r.to, r.under));
  return ceiling;
}

// A bridge face between the tunnel ceiling and the railing top stops the car at the face. True only on
// arrival: a car resting against the face (throttle held) is held there without another hit. Its speed
// stays at most the FLY thrust minimum (game.js: speed >= 18), so it can still climb out over the railing.
const HELD_SPEED = 18;
function faceRest(roof: Roof | undefined, car: Pick<RoofCar, 'distance' | 'altitude'>, previousDistance: number, front = 0) {
  if (!roof || car.altitude <= (roof.under ?? INSIDE_TOP) || car.altitude >= roof.railingTop) return undefined;
  for (const face of roof.faces) {
    const stop = face - front - REST;
    if (previousDistance < face && car.distance >= (front > 0 ? stop : face)) return stop;
  }
  return undefined;
}
export function blockNeonPortal(race: RoofRace, car: Pick<RoofCar, 'distance' | 'altitude' | 'tokyoShortcut'> & { speed: number }, previousDistance: number): boolean {
  let stop = faceRest(roofOf(race), car, previousDistance);
  // Tokyo's streamed faces clamp the measured nose, not the car pivot.
  // Legacy tunnel portals keep their existing contact positions.
  const front = race.trackId === 'tokyo' ? PLAYER_CONTACT_SIZE.front : 0;
  const reach = front > 0 ? front + REST : 0;
  if (stop === undefined && race.roofs) for (const roof of race.roofs) {
    if (roof.from > car.distance + reach || stop !== undefined) break;
    if (roof.branch === car.tokyoShortcut) stop = faceRest(roof, car, previousDistance, front);
  }
  if (stop === undefined) return false;
  car.distance = stop;
  if (previousDistance !== stop) return true;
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
