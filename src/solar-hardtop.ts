import { MathUtils, type Object3D } from 'three';
import { ref } from 'vue';

// Keep the driver's choice while the Garage, Home and race swap model instances.
export const solarRoofOpen = ref(false);
export const garageRoofModel = ref<string | null>(null);
export const raceRoofAvailable = ref(false);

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

export function hardtopMotion(root: Object3D) {
  const pose = bindHardtop(root);
  if (!pose) return;
  let travel = Number(solarRoofOpen.value), last = 0;
  pose(travel);
  return (time: number, animate: boolean) => {
    const target = Number(solarRoofOpen.value);
    const step = Math.max(0, time - last) / 2.35;
    last = time;
    if (travel === target) return;
    travel = animate ? travel + MathUtils.clamp(target - travel, -step, step) : target;
    pose(travel);
  };
}
