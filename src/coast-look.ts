import type { Color, Scene, Texture, Vector3, WebGLRenderer } from 'three';
import { createCoastEnvironments } from './coast-environment.ts';
import { COAST_ENV_VARIANTS, coastEnvPlan, type CoastEnvName } from './coast-lighting.ts';
import { coastSkyYaw, coastSunDirection } from './coast-sky.ts';
import { clearDay, trackLook } from './track-look.ts';
import type { VfxQuality } from './vfx-settings.ts';

interface Envs { get(name: CoastEnvName): Texture | undefined; preload(names: readonly CoastEnvName[]): Promise<unknown>;
  /** The cars' reflection map shows this variant's sky, or (null) the studio room it was made with. */
  paintCars?(name: CoastEnvName | null): void }
interface GradeUniforms { uniforms: { saturation: { value: number }; contrast: { value: number }; tint: { value: Color } } }
interface Options {
  scene: Pick<Scene, 'environment' | 'environmentIntensity'> & { environmentRotation?: { y: number } }; renderer: Pick<WebGLRenderer, 'toneMappingExposure'>;
  lens: GradeUniforms; room: Texture | null; roomIntensity: number; envs?: Envs; baseUrl?: string;
  /** The reflection map every car holds (car-reflections.ts); a `carSky` variant repaints it in place. */
  cars?: Texture;
  /** world.js sets each track's key light on a track change, just before `update`. With an HDRI the light shines from
   *  that HDRI's sun, turned (as the environment and the sky dome are) to Coast's sun azimuth. */
  sun?: { color: Color; intensity: number; position?: Vector3 };
}

/**
 * Per-time-of-day Coast look: environment map and its rotation, exposure, colour grade, bloom and sun. `update` is called every frame and is a
 * string compare unless the track/preset/tier changed. Everything it touches is a texture or uniform swap, so no
 * lit shader recompiles after GO; Low and every other track keep RoomEnvironment and an identity grade.
 */
export function createCoastLook({ scene, renderer, lens, room, roomIntensity, envs, baseUrl = '/', sun, cars }: Options) {
  const environments: Envs = envs ?? createCoastEnvironments(renderer as WebGLRenderer, baseUrl, cars); // tests inject `envs`; the real renderer is a full WebGLRenderer
  const grade = lens.uniforms;
  let key = '', pending = false;
  let applied: CoastEnvName | null = null, palette: { color: Color; intensity: number; position?: Vector3 } | null = null; // the track's own sun
  let paletteTrack = ''; // the track the procedural lighting was saved on
  let baseExposure = renderer.toneMappingExposure, appliedExposure = 0; // the exposure the HDRI on screen was given
  function applyRoom(trackId: string, daylight = false) {
    if (applied && trackId === paletteTrack && renderer.toneMappingExposure === appliedExposure) renderer.toneMappingExposure = baseExposure;
    scene.environment = room; scene.environmentIntensity = roomIntensity;
    grade.saturation.value = grade.contrast.value = 1; grade.tint.value.setRGB(1, 1, 1);
    if (scene.environmentRotation) scene.environmentRotation.y = 0;
    environments.paintCars?.(null);
    if (sun && palette && trackId === paletteTrack) { // on another track its own block already set the sun
      sun.color.copy(palette.color); sun.intensity = palette.intensity;
      if (palette.position) sun.position?.copy(palette.position);
    }
    applied = palette = null;
    if (daylight) applySun('day', trackId);
  }
  function applySun(name: CoastEnvName, trackId: string) {
    if (trackId !== paletteTrack) { palette = null; paletteTrack = trackId; }
    if (!sun) return;
    const light = COAST_ENV_VARIANTS[name].sun;
    palette ??= { color: sun.color.clone(), intensity: sun.intensity, position: sun.position?.clone() };
    sun.color.set(light.color); sun.intensity = light.intensity;
    if (sun.position && palette.position) coastSunDirection(name, sun.position).multiplyScalar(palette.position.length());
  }
  function applyVariant(name: CoastEnvName, texture: Texture, trackId: string) {
    if (!applied || renderer.toneMappingExposure !== appliedExposure) baseExposure = renderer.toneMappingExposure;
    const v = COAST_ENV_VARIANTS[name];
    scene.environment = texture; scene.environmentIntensity = v.intensity;
    renderer.toneMappingExposure = appliedExposure = name === 'day' && trackLook(trackId)?.dayExposure || v.exposure;
    grade.saturation.value = v.grade.saturation; grade.contrast.value = v.grade.contrast; grade.tint.value.setRGB(...v.grade.tint);
    if (scene.environmentRotation) scene.environmentRotation.y = coastSkyYaw(name);
    environments.paintCars?.(v.carSky ? name : null);
    applySun(name, trackId);
    applied = name;
  }
  return {
    get pending(): boolean { return pending; },
    /** Fetch the chosen HDRI while the existing showroom remains rendered. Already-loaded variants are reused. */
    preload(trackId: string, preset: string, quality: VfxQuality): Promise<unknown> {
      const plan = coastEnvPlan(trackId, preset, quality);
      return plan.kind === 'hdri' ? environments.preload([plan.variant]) : Promise.resolve();
    },
    update(trackId: string, preset: string, quality: VfxQuality) {
      const plan = coastEnvPlan(trackId, preset, quality);
      // Keyed by track as well: world.js resets the sun and exposure on a track change, so a track that shares the
      // last one's sky (Coast to Sky Spiral, both `day`) must have them applied again.
      const daylight = clearDay(trackId, preset);
      const next = plan.kind === 'room' ? (daylight ? `${trackId}:procedural-day` : 'room') : `${trackId}:${plan.variant}`;
      if (next === key) return;
      key = next; pending = false;
      if (plan.kind === 'room') return applyRoom(trackId, daylight);
      const ready = environments.get(plan.variant);
      if (ready) return applyVariant(plan.variant, ready, trackId);
      if (daylight || (applied && trackId !== paletteTrack)) applyRoom(trackId, daylight); // daylight also covers a pending or failed HDRI
      pending = true;
      const settle = () => {
        if (key !== next) return;
        const texture = environments.get(plan.variant);
        if (texture) applyVariant(plan.variant, texture, trackId);
        else if (applied) applyRoom(trackId, daylight);
        pending = false;
      };
      void environments.preload([plan.variant]).then(settle, settle);
    },
    /** Bloom strength before boost feedback: the variant's while its HDRI is on screen, else world.js's own. */
    bloomStrength: (fallback: number): number => applied ? COAST_ENV_VARIANTS[applied].bloom.strength : fallback,
    bloomThreshold: (fallback: number): number => applied ? COAST_ENV_VARIANTS[applied].bloom.threshold : fallback,
    dispose() { (environments as { dispose?: () => void }).dispose?.(); },
  };
}
