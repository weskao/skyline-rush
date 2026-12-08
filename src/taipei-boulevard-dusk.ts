import { Color, MathUtils } from 'three';
import { WORLD_THEMES } from './world-tour-themes.js';

const BASE = new Color(WORLD_THEMES.taipei.sun), AMBER = new Color('#ffd4aa');

/** Reuse the procedural sky and existing key light on the authored approach. */
export function createTaipeiDusk(weight: { value: number }, sunColor: Color) {
  return (trackId: string, preset: string, distance: number, endless: boolean): void => {
    if (trackId !== 'taipei') { weight.value = 0; return; }
    const amount = preset === 'track' && !endless ? 1 - MathUtils.smoothstep(distance,1320,1820) : 0;
    if (weight.value === amount) return;
    weight.value = amount;
    sunColor.copy(BASE).lerp(AMBER,amount);
  };
}
