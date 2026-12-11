// Which tracks have dedicated materials and scenery at Medium and above. The lighting plan (coast-lighting.ts)
// and the asset host (coast-assets.ts) read this entry, so a track opts in here, not with a second copy of them.
import type { CoastEnvName } from './coast-lighting.ts';
import type { VfxQuality } from './vfx-settings.ts';
import { TOKYO_MODEL_ID } from './model-manifest-tokyo.ts';
import { TOKYO_HOMES_ID } from './tokyo-homes-manifest.ts';
import { TOKYO_SHOPS_MODEL_ID } from './tokyo-shops-manifest.ts';
import { TOKYO_INFRA_MODEL_ID } from './tokyo-street-infra-manifest.ts';
import { TOKYO_ROADSIDE_ID } from './tokyo-roadside-manifest.ts';
import { TOKYO_YATAI_ID } from './tokyo-yatai-manifest.ts';

export interface TrackLook {
  /** Race visual preset → HDRI variant; a preset not listed keeps RoomEnvironment. */
  readonly env: Readonly<Record<string, CoastEnvName | undefined>>;
  /** Low and a pending or failed HDRI keep the `day` variant's key light (clearDay). */
  readonly sunny?: true;
  /** Exposure under the `day` HDRI in place of the variant's own: a kit built for night has a darker road and glass. */
  readonly dayExposure?: number;
  /** Material-manifest id of the KTX2 road set on the classic road mesh; none on a course that draws its own road. */
  readonly road?: string;
  /** Material-manifest id of the KTX2 road set on the helix course's own ribbon (spiral-look.ts). */
  readonly helix?: string;
  /** Material set on the World Tour renderer's own road. */
  readonly tour?: string;
  /** Material set on the World Tour tunnel lining and rail deck (tokyo-concrete.ts). */
  readonly lining?: string;
  /** Road-furniture decal atlas laid on the World Tour road (tokyo-road-decals.ts): two maps, no packed map. */
  readonly decals?: string;
  /** Road wetness per race visual preset, 0 dry .. 1 soaked; a preset not listed is dry. */
  readonly wetness: Readonly<Record<string, number>>;
  /** Model-manifest id of the close-scenery GLB; while it is drawn the cones, skyline and towers are hidden. */
  readonly scenery?: string;
  readonly boats?: string;
  readonly shops?: string;
  /** Model-manifest id of the landmark kit: drawn with a kit `scenery` (neon-scenery.ts), or on its own on the helix
   *  course (spiral-scenery.ts). */
  readonly landmarks?: string;
  /** Model-manifest id of Tokyo's residential lanes kit (tokyo-homes-layer.ts); Low and a failed load draw its fallback. */
  readonly homes?: string;
  /** Model-manifest id of the street vendors and local props drawn on top of a kit look (tokyo-yatai.ts). */
  readonly props?: string;
  /** Material-manifest id of the KTX2 set on the kit's land (neon-scenery.ts): the road's shader, tier and wetness. */
  readonly ground?: string;
  /** Model-manifest id of the street-infrastructure GLB (tokyo-street-infra.ts); boxes stand in until it joins. */
  readonly infra?: string;
  /** Model-manifest id of Tokyo's roadside blocks (tokyo-roadside-kit.ts); Low, Endless and a failed load keep the procedural facades. */
  readonly roadside?: string;
}

const TRACK_LOOKS: Readonly<Record<string, TrackLook>> = {
  coast: { env: { track: 'day', day: 'day', dusk: 'dusk', rain: 'rain', fog: 'fog' }, road: 'coast-asphalt', wetness: { rain: .85, dusk: .35, fog: .25 }, scenery: 'coast-scenery', boats: 'coast-boats' },
  // N2: night and rain night only; `track` is Neon's rainy default (board-effects.ts RAINY_TRACKS).
  neon: { env: { track: 'nightRain', rain: 'nightRain', night: 'night' }, road: 'neon-asphalt', wetness: { track: .85, rain: .85 }, scenery: 'neon-city', landmarks: 'neon-landmarks', ground: 'neon-pavement' },
  // A clear day above the clouds on the default and `day`. The procedural scene shares these presets.
  // Coast's day sky, Neon's asphalt set, always dry; the kit and the road set on every preset.
  spiral: { env: { track: 'day', day: 'day' }, sunny: true, helix: 'neon-asphalt', wetness: {}, landmarks: 'spiral-landmarks' },
  // Night by default; `day` is Coast's clear day (world-tour-lighting.ts turns the night lamps down).
  tokyo: { env: { day: 'day' }, sunny: true, dayExposure: 1.25, tour: 'neon-asphalt', lining: 'tokyo-concrete', decals: 'tokyo-road-decals', wetness: { track: .8, rain: .85 }, landmarks: TOKYO_MODEL_ID, homes: TOKYO_HOMES_ID, shops: TOKYO_SHOPS_MODEL_ID, infra: TOKYO_INFRA_MODEL_ID, props: TOKYO_YATAI_ID, roadside: TOKYO_ROADSIDE_ID },
};

export const trackLook = (trackId: string): TrackLook | undefined => Object.hasOwn(TRACK_LOOKS, trackId) ? TRACK_LOOKS[trackId] : undefined;

/** Shared quality gate for the detailed look of any registered track. */
export const detailedTrackLook = (trackId: string, quality: VfxQuality): TrackLook | undefined =>
  quality === 'low' ? undefined : trackLook(trackId);

/** The same clear day on every tier: the detailed scene's HDRI and the procedural scene's key light. */
export const clearDay = (trackId: string, preset: string): boolean => {
  const look = trackLook(trackId);
  return !!look?.sunny && Object.hasOwn(look.env, preset) && look.env[preset] === 'day';
};

/** The same time of day for the detailed and procedural Sky Spiral scenes. */
export const spiralDay = (trackId: string, preset: string): boolean => trackId === 'spiral' && clearDay(trackId, preset);
