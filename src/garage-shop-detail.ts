import { nextTick, onMounted, onUnmounted, ref, type Ref } from 'vue';

const COMPACT_SHOP = '(max-width: 610px) and (orientation: portrait)';
const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), [tabindex="0"]';

/** One real detail node, moved visually into a sheet on a narrow portrait or fold pane. */
export function useGarageShopDetail(store: Ref<HTMLElement | null>, canOpen: () => boolean) {
  const compact = ref(false);
  const detailOpen = ref(false);
  const detailPanel = ref<HTMLElement | null>(null);
  let origin: HTMLElement | null = null;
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
    detailOpen.value = true;
    void nextTick(() => detailPanel.value?.querySelector<HTMLButtonElement>('[data-studio-close-detail]')?.focus({ preventScroll: true }));
  }
  function closeDetail(restoreFocus = true) {
    if (!detailOpen.value) return;
    const trigger = origin;
    detailOpen.value = false;
    origin = null;
    if (restoreFocus) void nextTick(() => trigger?.focus({ preventScroll: true }));
  }
  function holdDetailFocus(event: KeyboardEvent) {
    if (!detailOpen.value || !detailPanel.value) return;
    const items = [...detailPanel.value.querySelectorAll<HTMLElement>(FOCUSABLE)]
      .filter(el => el.checkVisibility());
    const first = items[0], last = items.at(-1);
    if (!first || !last) { event.preventDefault(); detailPanel.value.focus(); return; }
    if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus({ preventScroll: true });
    }
  }
  return { compact, detailOpen, detailPanel, openDetail, closeDetail, holdDetailFocus };
}
