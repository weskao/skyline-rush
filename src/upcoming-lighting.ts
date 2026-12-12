import { Color, type DirectionalLight, type HemisphereLight, type Vector3, type WebGLRenderer } from 'three';
import { COAST_LIGHTING } from './coast-visuals.ts';
import { isUpcomingTrack, type UpcomingTrackId } from './upcoming-tracks.ts';

// Keep broad diffuse light for the road and silhouette. Bloom is reserved for
// small HDR cues such as rings, rail lights and thrusters.
const RACE_LIGHTS = {
  'dune-tempest': { sun: 1.35, fill: 1.2, exposure: .96 },
  'monsoon-ruins': { sun: .72, fill: 1.3, exposure: .97 },
  'skyfall-archipelago': { sun: 1.25, fill: 1.15, exposure: .94 },
  'volcanic-crown': { sun: 1.05, fill: 1.45, exposure: 1 },
  'stormline-megacity': { sun: .72, fill: 1.2, exposure: 1 },
  'frostbite-canyon': { sun: .9, fill: 1.25, exposure: .96 },
} satisfies Record<UpcomingTrackId, { sun: number; fill: number; exposure: number }>;

export const upcomingRaceLighting = (id: string) => isUpcomingTrack(id) ? RACE_LIGHTS[id] : undefined;

export function applyTrackLighting(id: string, upcoming: ReturnType<typeof upcomingRaceLighting>, tour: boolean, sunColor: string,
  sun: DirectionalLight, ambient: HemisphereLight, renderer: Pick<WebGLRenderer, 'toneMappingExposure'>): void {
  const coast = id === 'coast';
  sun.color.set(sunColor);
  sun.intensity = upcoming?.sun ?? (tour ? .75 : coast ? COAST_LIGHTING.sun : id === 'neon' ? .8 : id === 'aurora' ? 1.2 : 2.3);
  if (id === 'tokyo') sun.position.set(-215, 455, 145);
  else sun.position.set(tour ? -400 : -170, tour ? 230 : 100, tour ? 260 : -190);
  renderer.toneMappingExposure = upcoming?.exposure ?? (tour ? .86 : coast ? COAST_LIGHTING.exposure : 1.12);
  ambient.intensity = upcoming?.fill ?? (tour ? (id === 'cosmic' ? .62 : .98) : coast ? COAST_LIGHTING.ambient : id === 'neon' ? 1.1 : 1.7);
}

const STORMLINE_VIOLET_KEY=new Color('#b48cff');
const STORMLINE_OVERCAST_KEY=new Color('#a8bfd5');

/** Match the storm-cloud reflection without tinting the reference lamps, sky, or alternate presets. */
export function configureStormlineAtlasKey(color:Color,id:string,preset:string,quality:string,endless:boolean,inRun:boolean):void{
  if(id!=='stormline-megacity')return;
  const active=preset==='track'&&quality!=='low'&&!endless&&inRun;
  if(active&&color.equals(STORMLINE_VIOLET_KEY))color.copy(STORMLINE_OVERCAST_KEY);
  if(!active&&color.equals(STORMLINE_OVERCAST_KEY))color.copy(STORMLINE_VIOLET_KEY);
}

/** Lift Canyon's default daytime key away from the low rear-facing reflection angle. */
export function configureCanyonAtlasKeyDirection(position:Vector3,id:string,preset:string,quality:string,endless:boolean,inRun:boolean):void {
  if(id!=='canyon')return;
  position.y=preset==='track'&&quality!=='low'&&!endless&&inRun ? 160 : 100;
}

export const UPCOMING_BLOOM_THRESHOLD = 1.65;
export const UPCOMING_HOME_BLOOM = .07;
export const upcomingRaceBloom = (boostGlow: number) => .09 + Math.min(.09, boostGlow * .4);

export function configureBloom(pass: { enabled: boolean; strength: number; threshold: number },
  quality: string, strength: number, threshold: number, protectHighlights = false): void {
  pass.enabled = quality !== 'low';
  // Guard the car silhouette and bright road markings during the film without lowering scene exposure.
  pass.strength = protectHighlights ? strength * .28 : strength;
  pass.threshold = protectHighlights ? threshold + .45 : threshold;
}

/** Keep the finish camera and its highlight grade in lockstep across the Results handoff. */
export function configureRaceFilmBloom(pass: Parameters<typeof configureBloom>[0], quality: string, strength: number,
  threshold: number, opening: boolean, presentation: { finishCameraMs?: number | null; finishBackdropMs?: number | null },
  manualCamera: boolean): number | null {
  const time = manualCamera ? null : presentation.finishCameraMs ?? presentation.finishBackdropMs ?? null;
  configureBloom(pass, quality, strength, threshold, opening || time !== null);
  return time;
}

/** Let the cyan lamp glow without spilling into daylight or adding a Low-tier pass. */
export function configureStudioBloom(pass: Parameters<typeof configureBloom>[0], quality: string, ignition: boolean): boolean {
  const hdrPractical = ignition && quality !== 'low';
  configureBloom(pass, quality, hdrPractical ? .25 : .01, hdrPractical ? 1.55 : 1.1);
  return hdrPractical;
}
