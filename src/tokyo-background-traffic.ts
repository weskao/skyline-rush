import { Matrix4, Object3D } from 'three';
import type { BusMotion, createTrafficVehiclePool } from './tokyo-traffic-models.ts';
import { TOKYO_SIDE_STREETS } from './tokyo-layout.ts';
import { createTokyoPlacer } from './tokyo-placement.ts';

type Vehicles = ReturnType<typeof createTrafficVehiclePool>;

const PARKED_BUS: BusMotion = { roll: 0, bounce: 0, pitch: 0, signal: null };
// One parked copy of each vehicle, clear of the kerbs, stalls and the playable corridor.
const [busStreet, taxiStreet] = TOKYO_SIDE_STREETS;
const PARKED = [
  { id: 'tokyo-bus', at: (busStreet.from + busStreet.to) / 2, lateral: -29, yaw: Math.PI / 2, motion: PARKED_BUS },
  { id: 'tokyo-taxi', at: (taxiStreet.from + taxiStreet.to) / 2, lateral: 23, yaw: Math.PI / 2, motion: undefined },
] as const;
const AHEAD = 420, BEHIND = 100;
const modelQuality = (quality: string) => quality === 'ultra' ? 'high' : quality;

export function createTokyoBackgroundTraffic(layer: Object3D, vehicles?: Vehicles) {
  const place = createTokyoPlacer(), node = new Object3D(), world = new Matrix4();
  const spots = PARKED.map(item => {
    place(node, { ...item, height: -.12 });
    return { ...item, matrix: node.matrix.clone() };
  });
  let visible = false, distance = 0, loading = false;
  let prefetchedQuality: string | undefined, preload: Promise<void> | undefined;

  return {
    prefetch(id: string, quality: string): Promise<void> | undefined {
      if (id !== 'tokyo' || !vehicles) return;
      const tier = modelQuality(quality);
      if (tier !== prefetchedQuality) {
        prefetchedQuality = tier;
        loading = true;
        const request = vehicles.preload(quality);
        preload = request;
        void request.then(() => { if (preload === request) loading = false; });
      }
      return preload;
    },
    pending: (id: string, quality: string) => id === 'tokyo' && prefetchedQuality === modelQuality(quality) && loading,
    update(id: string, station: number, endless: boolean): void {
      visible = id === 'tokyo' && !endless;
      distance = station;
    },
    draw(): void {
      if (!visible || !vehicles || !layer.parent?.visible) return;
      layer.updateWorldMatrix(true, false);
      for (const spot of spots) {
        if (distance <= spot.at - AHEAD || distance >= spot.at + BEHIND) continue;
        vehicles.add(spot.id, world.multiplyMatrices(layer.matrixWorld, spot.matrix), spot.motion);
      }
    },
  };
}
