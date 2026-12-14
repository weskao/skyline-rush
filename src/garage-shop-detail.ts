import { nextTick, onMounted, onUnmounted, ref, type Ref } from 'vue';

const COMPACT_SHOP = '(max-width: 610px) and (orientation: portrait)';
const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), [tabindex="0"]';

/** One real detail node, moved visually into a sheet on a narrow portrait or fold pane. */
export function useGarageShopDetail(store: Ref<HTMLElement | null>, canOpen: () => boolean) {
  const compact = ref(false);
  const detailOpen = ref(false);
  const detailPanel = ref<HTMLElement | null>(null);
  let origin: HTMLElement | null = null;
  let offerFallback: HTMLElement | null = null;
  let resize: ResizeObserver | undefined;
  let query: MediaQueryList | undefined;
  const sync = () => {
    const width = store.value?.clientWidth ?? 0;
    const narrowFold = document.body.dataset.foldAxis === 'vertical' && width > 0 && width <= 610;
    compact.value = (query?.matches ?? false) || narrowFold;
    // On rotation the close button disappears and the detail moves back inline.
    // Restore the originating offer only when focus was inside the sheet.
    if (!compact.value) closeDetail(detailPanel.value?.contains(document.activeElement) ?? false);
  };
  onMounted(() => {
    query = matchMedia(COMPACT_SHOP);
    query.addEventListener('change', sync);
    resize = new ResizeObserver(sync);
    if (store.value) resize.observe(store.value);
    sync();
  });
  onUnmounted(() => { query?.removeEventListener('change', sync); resize?.disconnect(); });

  function openDetail(event?: Event) {
    if (!canOpen() || !compact.value || detailOpen.value) return;
    origin = event?.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    // The redeem button is replaced by Collection when ownership changes.
    offerFallback = origin?.closest('[data-demo-offer]')?.querySelector<HTMLElement>('.demo-item-preview') ?? null;
    detailOpen.value = true;
    void nextTick(() => focusDetail());
  }
  function closeDetail(restoreFocus = true) {
    if (!detailOpen.value) return;
    const trigger = origin, fallback = offerFallback;
    detailOpen.value = false;
    origin = offerFallback = null;
    if (restoreFocus) void nextTick(() => {
      (trigger?.isConnected && trigger.matches(FOCUSABLE) && trigger.checkVisibility() ? trigger : fallback)?.focus({ preventScroll: true });
    });
  }
  function focusDetail(target?: HTMLElement | null) {
    const panel = detailPanel.value;
    if (!detailOpen.value || !panel) return false;
    const isInside = target && panel.contains(target) && target.matches(FOCUSABLE) && target.checkVisibility();
    const fallback = panel.querySelector<HTMLElement>('[data-studio-close-detail]:not(:disabled)') ?? panel;
    (isInside ? target : fallback).focus({ preventScroll: true });
    return true;
  }
  function holdDetailFocus(event: KeyboardEvent) {
    if (!detailOpen.value || !detailPanel.value) return;
    const items = [...detailPanel.value.querySelectorAll<HTMLElement>(FOCUSABLE)]
      .filter(el => el.checkVisibility());
    const first = items[0], last = items.at(-1);
    if (!first || !last) { event.preventDefault(); detailPanel.value.focus(); return; }
    if (document.activeElement === detailPanel.value ||
        (event.shiftKey ? document.activeElement === first : document.activeElement === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus({ preventScroll: true });
    }
  }
  return { compact, detailOpen, detailPanel, openDetail, closeDetail, focusDetail, holdDetailFocus };
}
