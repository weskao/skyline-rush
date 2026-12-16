import { ref, watch } from 'vue';
import { garageSectionView, garageStudioView } from './garage-view-state.ts';

export const garageWheelCloseup = ref(false);

export function followGarageWheelCloseup(dialog: HTMLDialogElement, refresh: () => void) {
  const clear = () => { garageWheelCloseup.value = false; };
  watch([garageSectionView, () => garageStudioView.page, () => garageStudioView.mode], clear, { flush: 'sync' });
  watch(garageWheelCloseup, refresh, { flush: 'sync' });
  dialog.addEventListener('close', () => { if (!dialog.open) clear(); });
  dialog.addEventListener('cancel', event => {
    if (!garageWheelCloseup.value) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    clear();
    dialog.querySelector<HTMLButtonElement>('#garage-wheel-closeup')?.focus({ preventScroll: true });
  });
}
