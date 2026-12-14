import { nextTick, watch, type Ref } from 'vue';
import { garageStudioView, type garageSectionView } from './garage-view-state.ts';

type GarageSection = (typeof garageSectionView)['value'];
type CatalogSection = 'store' | 'collection';

interface InspectionReturnDeps {
  section: Ref<GarageSection>;
  catalog: Ref<HTMLElement | undefined>;
  nav: Ref<HTMLElement | undefined>;
  dialog: Ref<HTMLDialogElement | undefined>;
  selectSection: (next: GarageSection) => void;
}

/** Sends a player who inspected a cosmetic in the Studio back to the Store/Collection offer they left. */
export function useGarageInspectionReturn({ section, catalog, nav, dialog, selectSection }: InspectionReturnDeps) {
  let pending: { section: CatalogSection; scrollTop: number; trigger: HTMLElement | null } | null = null;
  function openCatalogInspection() {
    const source = section.value;
    const active = document.activeElement;
    // Store previews may start from a sheet that closes when its tab is hidden.
    // Anchor the return on the selected offer rather than that temporary button.
    const trigger = source === 'store'
      ? catalog.value?.querySelector<HTMLElement>('button.demo-item-preview[aria-pressed="true"]') ?? null
      : active instanceof HTMLElement && catalog.value?.contains(active) ? active : null;
    const scrollTop = catalog.value?.scrollTop ?? 0;
    selectSection('effects');
    if (source === 'store' || source === 'collection') pending = { section: source, scrollTop, trigger };
    dialog.value?.dispatchEvent(new Event('garage-preview-inspection'));
  }
  watch(() => garageStudioView.page, (page, previous) => {
    if (page !== 'home' || previous !== 'studio' || !pending || !dialog.value?.open) return;
    const { section: origin, scrollTop, trigger } = pending;
    selectSection(origin);
    void nextTick(() => {
      if (!dialog.value?.open || section.value !== origin || garageStudioView.page !== 'home') return;
      if (catalog.value) catalog.value.scrollTop = scrollTop;
      const target = trigger?.checkVisibility() ? trigger
        : nav.value?.querySelector<HTMLElement>(`[data-garage-section="${origin}"]`);
      target?.focus({ preventScroll: true });
    });
  });
  return { openCatalogInspection, clearInspectionReturn: () => { pending = null; } };
}
