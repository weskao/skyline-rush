import type { PointLight } from 'three';
import { TOKYO_RAIL } from './tokyo-layout.ts';

const TOKYO_LIGHTS = {
  rail: { color: '#f4a44f', intensity: .22, offset: 11, height: 3.45 },
  works: { color: '#f1aa64', intensity: .19, offset: 15, height: 5 },
  cyan: { color: '#92bcdc', intensity: .18, offset: 17, height: 8.5 },
  rose: { color: '#d6a2be', intensity: .17, offset: 17, height: 8.5 },
};

function tokyoStreetLight(station: number, side: number) {
  if (station >= TOKYO_RAIL.from && station <= TOKYO_RAIL.to) return TOKYO_LIGHTS.rail;
  if (station >= 3060 && station <= 4620) return TOKYO_LIGHTS.works;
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
