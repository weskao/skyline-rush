import { MathUtils, type Object3D } from 'three';
import { ref } from 'vue';
import type { AirflowMotion } from './airflow-geometry.ts';

// Keep the driver's choice while the Garage, Home and race swap model instances.
export const solarRoofOpen = ref(false);
export const garageRoofModel = ref<string | null>(null);
// Availability of the equipped driving model, shared by the toolbar and Driving settings.
export const raceRoofAvailable = ref(false);

export function toggleRaceRoof(): void {
  if (raceRoofAvailable.value) solarRoofOpen.value = !solarRoofOpen.value;
}

export function bindHardtop(root: Object3D) {
  const roof = root.getObjectByName('solar_roof'), deck = root.getObjectByName('solar_deck');
  if (!roof || !deck) return;
  const closed = roof.position.clone();
  const ease = MathUtils.smoothstep;
  return (t: number) => {
    // The rear clamshell opens first and closes after the panel clears the headrests.
    deck.rotation.x = .72 * (ease(t, 0, .25) - ease(t, .76, 1));
    const slide = ease(t, .23, .66), lower = ease(t, .49, .78);
    roof.position.y = closed.y + .09 * ease(t, .15, .32) - .57 * lower;
    roof.position.z = closed.z + .925 * slide;
    roof.rotation.x = .18 * (ease(t, .27, .48) - ease(t, .52, .72));
  };
}

/** The roof and rear deck for the airflow fit (aero-vfx.js), in the authored pose: the deck lifts above the closed
 *  shell mid-travel, so the samples cover each easing stage in bindHardtop. */
export function hardtopAirflow(root: Object3D): AirflowMotion | undefined {
  const pose = bindHardtop(root), parts = [root.getObjectByName('solar_roof'), root.getObjectByName('solar_deck')];
  return pose && { parts: parts as Object3D[], pose, samples: [0, .12, .25, .37, .5, .62, .76, .88, 1] };
}

/** onShape: the roof settled closed (0) or open (1), or is on its way ('sweep'), for the airflow that fits it. */
export function hardtopMotion(root: Object3D, onShape?: (shape: 0 | 1 | 'sweep') => void) {
  const pose = bindHardtop(root);
  if (!pose) return;
  let travel = Number(solarRoofOpen.value), last = 0;
  pose(travel);
  onShape?.(travel as 0 | 1);
  return (time: number, animate: boolean) => {
    const target = Number(solarRoofOpen.value);
    const step = Math.max(0, time - last) / 2.35;
    last = time;
    if (travel === target) return;
    travel = animate ? travel + MathUtils.clamp(target - travel, -step, step) : target;
    pose(travel);
    onShape?.(travel === target ? target as 0 | 1 : 'sweep');
  };
}
