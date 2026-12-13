import { Color, PointLight, type DirectionalLight, type HemisphereLight, type Scene } from 'three';
import { COAST_ENV_VARIANTS } from './coast-lighting.ts';
import { TOKYO_RAIL } from './tokyo-layout.ts';
import { clearDay } from './track-look.ts';

/** Tokyo's `day` scene: a clear, sunny day on every tier (owner, 2026-12-07). */
export const tokyoSunny = (trackId: string, preset: string): boolean => trackId === 'tokyo' && clearDay(trackId, preset);

const TOUR_LIGHT = Object.freeze({ fill: .98, sun: .75 }), COSMIC_LIGHT = Object.freeze({ fill: .62, sun: .75 });
const TOKYO_NIGHT = Object.freeze({ fill: .8, sun: .49 }), TOKYO_DAY = Object.freeze({ fill: 1, sun: COAST_ENV_VARIANTS.day.sun.intensity });
/** Sky fill and key light world.js writes every frame (before the Alpine bore fade); constant rows, nothing allocated. */
export const tourLight = (trackId: string, sunny: boolean): { readonly fill: number; readonly sun: number } =>
  trackId === 'tokyo' ? sunny ? TOKYO_DAY : TOKYO_NIGHT : trackId === 'cosmic' ? COSMIC_LIGHT : TOUR_LIGHT;

interface BoreSection { type: string; from: number; to: number }
type LampPlacement = (id: string, d: number, x: number, y: number, origin: number) => readonly [number, number, number];

/** Smooth mountain bore lighting over 38 m for readability; light count is constant across Alpine. */
export function createTourBoreLighting(scene: Scene, ambient: HemisphereLight, sunlight: DirectionalLight,
  tourIds: ReadonlySet<string>, place: LampPlacement) {
  const tunnelLights = [-1, 1].map(() => new PointLight('#b5a27b', 0, 35, 2));
  for (const light of tunnelLights) { light.visible = false; scene.add(light); }
  return (track: string, sections: readonly BoreSection[], distance: number, sunny: boolean): void => {
    if (!tourIds.has(track)) {
      for (const light of tunnelLights) light.visible = false;
      return;
    }
    const alpine = track === 'alpine';
    const bore = alpine ? sections.find(s =>
      (s.type === 'tunnel' || s.type === 'boost-tunnel') && distance >= s.from && distance <= s.to) : undefined;
    const fade = bore ? Math.min(1, (distance - bore.from) / 38, (bore.to - distance) / 38) : 0;
    const key = tourLight(track, sunny);
    ambient.intensity = key.fill * (1 - .67 * fade);
    sunlight.intensity = key.sun * (1 - .88 * fade);
    tunnelLights.forEach((light, i) => {
      light.visible = alpine; // Changing the visible-light count mid-race recompiles every lit shader.
      light.intensity = .65 * fade;
      light.color.set(i === 0 ? '#ba9c74' : '#9c9989');
      light.position.fromArray(place(track, distance + 21, (i === 0 ? -1 : 1) * 11.7, 8, distance));
    });
  };
}

/** Share of a kit lamp's night glow left in daylight; the tower's baked floodlight is its paint and stays. */
export const tokyoLampGain = (name: string, sunny: boolean): number => !sunny || name === 'Tower wash' ? 1 : .12;

/** Day albedo for a surface coloured for night (Tokyo's asphalt): a colour write on the change, restored as found.
 *  `pave` and a track change reset the colour themselves, which is seen here as a colour that is no longer ours. */
export function createDayTint(gain: number) {
  const was = new Color(), now = new Color();
  let target: { color: Color } | null = null;
  return (material: { color: Color }, sunny: boolean): void => {
    if (target && (target !== material || !sunny)) { if (target.color.equals(now)) target.color.copy(was); target = null; }
    if (!sunny || target && material.color.equals(now)) return;
    was.copy(material.color); material.color.copy(now.copy(was).multiplyScalar(gain)); target = material;
  };
}

const DAY_SKY = { top: '#1a5fc2', horizon: '#8ec3f0', cloudTint: '#ffffff', cloudOpacity: .4, ground: '#8a9199', fog: '#bcd6e8' };
export interface DaylightTargets {
  /** The procedural sky's uniforms (Low, and Medium+ until the day HDRI dome shows). */
  sky: Record<'top' | 'horizon' | 'cloudTint', { value: Color }> & Record<'cloudOpacity' | 'cloudSun', { value: number }>;
  /** The ground plane's uniforms: the palette's night colours otherwise. */
  ground: Record<'ground' | 'fogColor', { value: Color }>;
  /** The sun disc, placed on the HDRI's sun by coast-sky.ts only while its dome shows. */
  disc: { visible: boolean }; dome: { visible: boolean };
}
/** What race-visuals.ts's shared grey `day` haze leaves as night on Tokyo. Call after `raceVisuals.apply`: it restores
 *  the sky colours it owns, this restores the rest. Writes on a change only, plus one boolean per sunny frame. */
export function createTokyoDaylight({ sky, ground, disc, dome }: DaylightTargets) {
  const groundWas = new Color(), fogWas = new Color();
  let on = false, cloudSunWas = 1, discWas = false;
  return {
    update(sunny: boolean, onTokyo: boolean): void {
      if (sunny && !on) {
        cloudSunWas = sky.cloudSun.value; discWas = disc.visible; groundWas.copy(ground.ground.value); fogWas.copy(ground.fogColor.value);
        sky.top.value.set(DAY_SKY.top); sky.horizon.value.set(DAY_SKY.horizon); sky.cloudTint.value.set(DAY_SKY.cloudTint);
        sky.cloudOpacity.value = DAY_SKY.cloudOpacity; sky.cloudSun.value = 1;
        ground.ground.value.set(DAY_SKY.ground); ground.fogColor.value.set(DAY_SKY.fog);
      } else if (!sunny && on && onTokyo) { // another track's own block has already set these
        sky.cloudSun.value = cloudSunWas; disc.visible = discWas; ground.ground.value.copy(groundWas); ground.fogColor.value.copy(fogWas);
      }
      if (on = sunny) disc.visible = dome.visible;
    },
  };
}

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
  place: LampPlacement, sunny = false, openingTokyo = false): void {
  const lit = !reducedMotion && ['taipei', 'tokyo', 'coastal'].includes(trackId);
  lamps.forEach((lamp, index) => {
    lamp.visible = lit;
    if (!lit) return;
    const side = index === 0 ? -1 : 1;
    const street = trackId === 'tokyo' ? tokyoStreetLight(distance, side) : null;
    lamp.intensity = sunny ? 0 : street?.intensity ?? (trackId === 'taipei' ? .22 : .17); // still visible: the light count is a shader key
    const openingTint = openingTokyo && street && !sunny ? (side < 0 ? TOKYO_LIGHTS.cyan : TOKYO_LIGHTS.rose).color : undefined;
    lamp.color.set(openingTint ?? street?.color ?? (trackId === 'coastal' ? '#c4c9b7' : '#cfbf9f'));
    lamp.position.fromArray(place(trackId, distance + 26, side * (street?.offset ?? 17), street?.height ?? 10.5, distance));
  });
}
