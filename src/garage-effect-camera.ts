import { watch } from 'vue';
import { garageEffectFocus, garageSectionView } from './garage-view-state.ts';

/**
 * The highlighted effect belongs to its section: a new section starts unfocused. It is a
 * highlight only: an effect tab or card never moves the Garage or Inspect camera.
 * App-lifetime watcher, registered once by `setupGarageUI` like its section watcher.
 */
export function followGarageEffect(): void {
  watch(garageSectionView, () => { garageEffectFocus.value = ''; }, { flush: 'sync' });
}
