import { watch } from 'vue';
import { effectFocus } from './cinematic-navigation.ts';
import { garageEffectFocus, garageSectionView } from './garage-view-state.ts';

/**
 * Re-aim the Studio only when the previewed effect moves between the rear (exhaust, trails)
 * and the low side (wheels, body flow). A new section starts unfocused. App-lifetime watchers,
 * registered once by `setupGarageUI` like its section watcher.
 */
export function followGarageEffect(inspecting: () => boolean, aim: (effect: string) => void): void {
  watch(garageSectionView, () => { garageEffectFocus.value = ''; }, { flush: 'sync' });
  watch(() => effectFocus(garageEffectFocus.value), () => {
    if (inspecting() && garageSectionView.value === 'effects') aim(garageEffectFocus.value);
  }, { flush: 'sync' });
}
