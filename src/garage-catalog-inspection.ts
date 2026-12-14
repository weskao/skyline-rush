import { nextTick, watch, type Ref } from 'vue';
import { garageSectionView, garageStudioView } from './garage-view-state.ts';

type Section = typeof garageSectionView.value;
type CatalogInspectionOptions = {
  dialog: Ref<HTMLDialogElement | undefined>;
  catalog: Ref<HTMLElement | undefined>;
  nav: Ref<HTMLElement | undefined>;
  selectSection: (section: Section) => void;
};

/** Preserve the catalog's selection, scroll and focus across preview navigation. */
export function useGarageCatalogInspection({ dialog, catalog, nav, selectSection }: CatalogInspectionOptions) {
  let inspectionReturn: { section: 'store' | 'collection'; scrollTop: number; trigger: HTMLElement | null } | null = null;
  function openCatalogInspection() {
    const source = garageSectionView.value;
    const active = document.activeElement;
    // Store previews may start from a sheet that closes when its tab is hidden.
    // Anchor the return on the selected offer rather than that temporary button.
    const trigger = source === 'store'
      ? catalog.value?.querySelector<HTMLElement>('button.demo-item-preview[aria-pressed="true"]') ?? null
      : active instanceof HTMLElement && catalog.value?.contains(active) ? active : null;
    const scrollTop = catalog.value?.scrollTop ?? 0;
    selectSection('effects');
    if (source === 'store' || source === 'collection') inspectionReturn = { section: source, scrollTop, trigger };
    dialog.value?.dispatchEvent(new Event('garage-preview-inspection'));
  }
  watch(() => garageStudioView.page, (page, previous) => {
    if (page !== 'home' || previous !== 'studio' || !inspectionReturn || !dialog.value?.open) return;
    const { section: origin, scrollTop, trigger } = inspectionReturn;
    selectSection(origin);
    void nextTick(() => {
      if (!dialog.value?.open || garageSectionView.value !== origin || garageStudioView.page !== 'home') return;
      if (catalog.value) catalog.value.scrollTop = scrollTop;
      const target = trigger?.checkVisibility() ? trigger
        : nav.value?.querySelector<HTMLElement>(`[data-garage-section="${origin}"]`);
      target?.focus({ preventScroll: true });
    });
  });
  return { open: openCatalogInspection, clear() { inspectionReturn = null; } };
}
