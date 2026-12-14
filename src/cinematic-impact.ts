import type { PerspectiveCamera } from 'three';

/** A camera hit authored on a shot: `at` and `ms` are shot time; shake and kick are metres, punch is degrees of FOV. */
export interface CinematicImpact { at: number; ms: number; shake?: number; kick?: number; punch?: number }
/** Hard caps: the picture moves a few percent of a frame and only ever backs away from the car. */
export const IMPACT_LIMIT = { shake: .1, kick: .45, punch: 7 } as const;

const sample = { x: 0, y: 0, z: 0, fov: 0 };
const ATTACK_MS = 45;
const cap = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

/** Pure function of shot time. Returns one reused object: camera-right, camera-up, backward metres and added FOV. */
export function sampleCinematicImpact(impacts: readonly CinematicImpact[] | undefined, shotMs: number) {
  sample.x = sample.y = sample.z = sample.fov = 0;
  if (!impacts) return sample;
  for (const hit of impacts) {
    const t = shotMs - hit.at;
    if (t < 0 || t >= hit.ms) continue;
    const attack = Math.min(ATTACK_MS, hit.ms * .25), left = (hit.ms - t) / (hit.ms - attack);
    const level = t < attack ? t / attack : left * left, seconds = t / 1000, shake = (hit.shake ?? 0) * level;
    // Two incommensurate rates read as a rattle, not a wobble; no random source.
    sample.x += shake * Math.sin(seconds * 83);
    sample.y += shake * Math.sin(seconds * 127 + 1.3);
    sample.z += (hit.kick ?? 0) * level;
    sample.fov += (hit.punch ?? 0) * level;
  }
  sample.x = cap(sample.x, IMPACT_LIMIT.shake);
  sample.y = cap(sample.y, IMPACT_LIMIT.shake);
  sample.z = Math.max(0, Math.min(IMPACT_LIMIT.kick, sample.z));
  sample.fov = Math.max(0, Math.min(IMPACT_LIMIT.punch, sample.fov));
  return sample;
}

/** Offsets an already posed film camera. The director restores position and lens in its own `finally`. */
export function applyCinematicImpact(camera: PerspectiveCamera, impacts: readonly CinematicImpact[] | undefined, shotMs: number): void {
  const hit = sampleCinematicImpact(impacts, shotMs);
  if (hit.x === 0 && hit.y === 0 && hit.z === 0 && hit.fov === 0) return;
  camera.translateX(hit.x).translateY(hit.y).translateZ(hit.z);
  camera.fov += hit.fov;
  camera.updateProjectionMatrix();
}
