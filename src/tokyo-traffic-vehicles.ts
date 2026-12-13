// Traffic vehicles that belong to one map. This is the one definition of each vehicle (id, GLB paths, measured size):
// the simulation takes its contact box from it, the traffic renderer its model and stand-in, and a later Garage entry
// can read the same record. Both GLBs follow the playable-car contract (ground-centre pivot, nose toward -Z, metres,
// roadster2 rig node names), so making one a player car needs no rebuild.

/** Contact box from the model pivot, in road metres (the shape vehicle-contact-size.js uses for every car). `height`: the
 * roof above the road, solid up to it and a surface on top (vehicle-roof.ts); a body without one is 1.8 m tall. */
export interface VehicleBody { readonly halfWidth: number; readonly front: number; readonly rear: number; readonly height?: number }
export interface TrafficVehicle {
  readonly id: string;
  /** Under the app base URL; the low LOD is drawn on the Low graphics tier. */
  readonly glb: string; readonly lowGlb: string;
  /** Metres, as `assets-src/<id>/bounds.json` measures the shipped model. */
  readonly length: number; readonly width: number; readonly height: number; readonly wheelbase: number; readonly wheelRadius: number;
  readonly body: VehicleBody;
  /** Stand-in colours while the GLB loads or when it cannot be loaded: body, and the band along its flank. */
  readonly paint: string; readonly band: string;
}

const vehicle = (id: string, length: number, width: number, height: number, wheelbase: number, wheelRadius: number,
  paint: string, band: string, front = length / 2, rear = length / 2): TrafficVehicle => Object.freeze({
  id, glb: `models/${id}/${id}.glb`, lowGlb: `models/${id}/${id}-low.glb`, length, width, height, wheelbase, wheelRadius,
  body: Object.freeze({ halfWidth: width / 2, front, rear, height }), paint, band,
});

export const TRAFFIC_VEHICLES: Readonly<Record<string, TrafficVehicle>> = Object.freeze({
  'tokyo-bus': vehicle('tokyo-bus', 10, 2.49, 3.296, 5.22, 0.48, '#f2f4ee', '#1f8a4c'),
  'tokyo-taxi': vehicle('tokyo-taxi', 4.747, 1.695, 1.645, 2.77, 0.31, '#16181c', '#f2c230', 2.196, 2.551),
});

/** Slots repeat in spawn order, so increasing traffic density keeps the mix. */
export interface TrafficMix { readonly cycle: number; readonly slots: readonly (readonly [string, readonly number[]])[] }
export const TRAFFIC_MIX: Readonly<Record<string, TrafficMix>> = Object.freeze({
  tokyo: { cycle: 20, slots: [['tokyo-bus', [0, 4, 10]], ['tokyo-taxi', [1, 2, 6, 8, 14]]] },
});

/** The vehicle of traffic car `index` on a map, or null for the shared traffic styles. Pure in (map, seed, index). */
export function trafficVehicleAt(trackId: string, seed: number, index: number): TrafficVehicle | null {
  const mix = Object.hasOwn(TRAFFIC_MIX, trackId) ? TRAFFIC_MIX[trackId] : null;
  if (!mix) return null;
  const slot = index % mix.cycle, pair = Math.floor(slot / 2);
  // Seed adjacent swaps so both kinds stay in the opening pair and keep their spread down the road.
  const seededSlot = slot ^ ((seed >>> pair) & 1);
  for (const [id, slots] of mix.slots) if (slots.includes(seededSlot)) return TRAFFIC_VEHICLES[id];
  return null;
}

interface TrafficRace { trackId: string; layoutSeed: number; endless?: unknown; traffic: { kind?: string; body?: VehicleBody }[] }
/** Marks a new race's traffic. Endless streams traffic of its own (endless-highway.ts) and keeps the shared styles. */
export function assignTrafficVehicles(race: TrafficRace): void {
  if (race.endless) return;
  race.traffic.forEach((car, index) => {
    const kind = trafficVehicleAt(race.trackId, race.layoutSeed, index);
    if (kind) { car.kind = kind.id; car.body = kind.body; }
  });
}

/** Project the frozen Tokyo traffic poses back on their lanes. The extrapolation reaches the exact grid pose at GO. */
export function tokyoTrafficPreRoll<T extends { distance: number }>(
  car: { speed: number }, pose: T, time: number, out: Partial<T>,
): T {
  if (time >= 0) return pose;
  return Object.assign(out, pose, { distance: pose.distance + car.speed * Math.max(-3, time) });
}
