import { onMounted, onUnmounted, ref } from 'vue';
import { currentFoldableLayout } from './foldable-viewport.ts';
import { garageNavPlacement, resolveGarageLayoutTier } from './garage-device-layout.ts';
import type { GarageLayoutInput, GarageLayoutTier, GarageNavPlacement } from './garage-device-layout.ts';

/** Reactive Garage layout tier and tab placement; one listener set, no per-frame work. */
export function useGarageLayout() {
  const tier = ref<GarageLayoutTier>('desktop');
  const nav = ref<GarageNavPlacement>('catalog');
  let coarse: MediaQueryList | undefined;
  let fold: MutationObserver | undefined;
  let frame = 0;
  const read = (): GarageLayoutInput => ({
    width: window.innerWidth, height: window.innerHeight,
    coarse: coarse?.matches ?? false, fold: currentFoldableLayout(),
  });
  const sync = (): void => {
    frame = 0;
    const input = read();
    tier.value = resolveGarageLayoutTier(input);
    nav.value = garageNavPlacement(input);
  };
  // The fold module refreshes on the same resize; read after it in the next frame.
  const schedule = (): void => { if (!frame) frame = requestAnimationFrame(sync); };
  onMounted(() => {
    coarse = matchMedia('(pointer: coarse)');
    coarse.addEventListener('change', schedule);
    addEventListener('resize', schedule);
    // The first segment stamp can arrive after Vue mounts but before a resize event.
    fold = new MutationObserver(schedule);
    fold.observe(document.body, { attributes: true, attributeFilter: ['data-fold-axis', 'style'] });
    sync();
  });
  onUnmounted(() => {
    coarse?.removeEventListener('change', schedule);
    removeEventListener('resize', schedule);
    fold?.disconnect();
    if (frame) cancelAnimationFrame(frame);
  });
  return { tier, nav };
}
