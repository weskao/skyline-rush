import type { PointLight } from 'three';
import { TOKYO_RAIL } from './tokyo-layout.ts';

const TOKYO_LIGHTS = {
  rail: { color: '#ffb36d', intensity: 9, offset: 10.8, height: 3.7 },
  works: { color: '#f5a95d', intensity: 12, offset: 15, height: 5.0 },
  porch: { color: '#ffcca0', intensity: 15, offset: 18, height: 4.8 },
  cyan: { color: '#a3d5fa', intensity: 8, offset: 17, height: 7.5 },
  rose: { color: '#f0ad91', intensity: 10, offset: 17, height: 7.5 },
};

function tokyoStreetLight(station: number, side: number) {
  if (station >= TOKYO_RAIL.from && station <= TOKYO_RAIL.to) return TOKYO_LIGHTS.rail;
  if (station >= 3060 && station <= 4620) return TOKYO_LIGHTS.works;
  if (station >= 1360 && station < 3060 || station >= 4630 && station <= 5450) return TOKYO_LIGHTS.porch;
  return side < 0 ? TOKYO_LIGHTS.cyan : TOKYO_LIGHTS.rose;
}

/** Keep the light count fixed when a World Tour car crosses between lighting districts. */
export function updateWorldTourLamps(lamps: readonly PointLight[], trackId: string, distance: number, reducedMotion: boolean,
  place: (id: string, d: number, x: number, y: number, origin: number) => readonly [number, number, number]): void {
  const lit = !reducedMotion && ['taipei', 'tokyo', 'coastal'].includes(trackId);
  lamps.forEach((lamp, index) => {
    lamp.visible = lit;
    if (!lit) return;
    const side = index === 0 ? -1 : 1;
    const street = trackId === 'tokyo' ? tokyoStreetLight(distance, side) : null;
    lamp.intensity = street?.intensity ?? (trackId === 'taipei' ? .22 : .17);
    lamp.color.set(street?.color ?? (trackId === 'coastal' ? '#c4c9b7' : '#cfbf9f'));
    lamp.position.fromArray(place(trackId, distance + 26, side * (street?.offset ?? 17), street?.height ?? 10.5, distance));
  });
}
