import { Color, MathUtils } from 'three';
import { WORLD_THEMES } from './world-tour-themes.js';

const BASE = new Color(WORLD_THEMES.taipei.sun), AMBER = new Color('#ffd4aa');

const officeDusk = (distance: number) => 1 - MathUtils.smoothstep(distance,1320,1820);
const gateDusk = (distance: number) => .69 * MathUtils.smoothstep(distance,1855,2040)
  * (1 - MathUtils.smoothstep(distance,2300,2745));
const marketDusk = (distance: number) => .76 * MathUtils.smoothstep(distance,4415,4910)
  * (1 - MathUtils.smoothstep(distance,5330,5890));
const riverDusk = (distance: number) => .88 * MathUtils.smoothstep(distance,6670,7460)
  * (1 - .21 * MathUtils.smoothstep(distance,9310,10030));

/** Reuse the existing sky and key light on the opening boulevard, historic gate, temple market and riverside return. */
export function createTaipeiDusk(weight: { value: number }, sunColor: Color) {
  return (trackId: string, preset: string, distance: number, endless: boolean): void => {
    if (trackId !== 'taipei') { weight.value = 0; return; }
    const amount = preset === 'track' && !endless ? Math.max(officeDusk(distance),gateDusk(distance),marketDusk(distance),riverDusk(distance)) : 0;
    if (weight.value === amount) return;
    weight.value = amount;
    sunColor.copy(BASE).lerp(AMBER,amount);
  };
}
