import { dialogNavigation, dialogTabIndex } from './dialog-navigation.ts';
import { getLocale, t } from './i18n.ts';
import { CIRCUIT_ID } from './circuit-track.ts';
import { createRouteMap } from './route-map.ts';
import { setupRouteMapPreview } from './route-map-preview.ts';
import { syncTrackTeaser } from './track-teaser.ts';
import { matchesTrackGalleryFilter, type TrackGalleryFilter } from './track-gallery-filters.ts';
import { setAttributeIfChanged } from './hud-dom.ts';
import { setupTrackGalleryFocus } from './track-gallery-focus.ts';
import { loadBests } from './history-achievements.ts';
import { recordTrackId } from './record-layout.ts';
import { timeString } from './time-format.ts';

const trackId = (card: HTMLButtonElement): string => card.dataset.track ?? card.dataset.upcomingTrack ?? '';
const chooser = (): HTMLDialogElement => document.querySelector<HTMLDialogElement>('#track-chooser')!;
const trackOpener = (): HTMLButtonElement => document.querySelector<HTMLButtonElement>('#lobby-tracks-toggle')!;
let circuitHomeMap: ReturnType<typeof createRouteMap> | undefined;

/** Static route copies are bounded by the two visible slots; preserve nodes until geometry or locale changes. */
export function syncCopiedRouteMap(slot: HTMLElement, map: Element | null | undefined, track: string): void {
  const current = slot.firstElementChild;
  if (map ? !current?.isEqualNode(map) : current !== null) slot.replaceChildren(...(map ? [map.cloneNode(true)] : []));
  if (slot.dataset.theme !== track) slot.dataset.theme = track;
}
function copyRouteMap(slot: HTMLElement, card: Element | undefined | null, track: string): void {
  syncCopiedRouteMap(slot, card?.querySelector('.track-route-map')?.firstElementChild, track);
}

/** Observe only visible chooser visits; a queued callback from a previous visit is stale. */
export function createTrackPreviewVisibility(root: HTMLElement) {
  const previews = Array.from(root.querySelectorAll<HTMLElement>('.track-preview'));
  let observer: IntersectionObserver | undefined;
  return {
    start() {
      if (observer) return;
      const current = new IntersectionObserver(entries => {
        if (observer !== current) return;
        for (const entry of entries) {
          const { dataset } = entry.target as HTMLElement, visible = String(entry.isIntersecting);
          if (dataset.visible !== visible) dataset.visible = visible;
        }
      }, { root });
      observer = current;
      for (const preview of previews) current.observe(preview);
    },
    stop() {
      observer?.disconnect();
      observer = undefined;
      for (const preview of previews) if (preview.dataset.visible === 'true') preview.dataset.visible = 'false';
    },
  };
}

// Keep browsing separate from staging; don't consume wheel events or move the focused arrow at an edge.
function setupTrackGalleryBrowse(dialog: HTMLDialogElement, list: HTMLElement) {
  const prev = dialog.querySelector<HTMLButtonElement>('#track-gallery-prev')!;
  const next = dialog.querySelector<HTMLButtonElement>('#track-gallery-next')!;
  const wide = window.matchMedia('(min-width: 1200px) and (min-height: 701px)');
  const sync = () => {
    if (!wide.matches || document.body.hasAttribute('data-fold-axis')) return;
    const left = list.scrollLeft;
    const remaining = list.scrollWidth - list.clientWidth - left;
    setAttributeIfChanged(prev, 'aria-disabled', String(left <= 1));
    setAttributeIfChanged(next, 'aria-disabled', String(remaining <= 1));
  };
  for (const [button, direction] of [[prev, -1], [next, 1]] as const) {
    button.addEventListener('click', () => {
      if (!dialog.open || button.getAttribute('aria-disabled') === 'true') return;
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('vfx-comfort');
      list.scrollBy({ left: direction * Math.round(list.clientWidth * .75), behavior: calm ? 'instant' : 'smooth' });
      sync();
    });
  }
  return {
    sync, wide,
    open() {
      list.addEventListener('scroll', sync, { passive: true });
      window.addEventListener('resize', sync);
      sync();
    },
    close() {
      list.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
    },
  };
}

/** Close Home-only controls before a race can leave them covering its return path. */
export function publishRacePhase(phase: string): void {
  if (phase !== 'ready' && document.body.dataset.phase === 'ready') {
    document.getElementById('lobby-modes-toggle')?.setAttribute('aria-expanded', 'false');
  }
  document.body.dataset.phase = phase;
}

export function setupLobbyPickers(applyTrack: (id: string) => void, getTrack: () => string, onStage: (id: string | null) => void = () => {}, downloadSelected: (id: string) => Promise<boolean> | null = () => null, paintSelection = () => {}) {
  const mode = document.querySelector<HTMLButtonElement>('#lobby-modes-toggle')!;
  const opener = trackOpener();
  const dialog = chooser();
  const list = dialog.querySelector<HTMLElement>('.track-select')!;
  const previews = createTrackPreviewVisibility(list);
  const browse = setupTrackGalleryBrowse(dialog, list);
  const trackFocus = setupTrackGalleryFocus(dialog, list, browse.wide);
  const cards = Array.from(dialog.querySelectorAll<HTMLButtonElement>('.track-card-select'));
  const filters = Array.from(dialog.querySelectorAll<HTMLButtonElement>('[data-track-filter]'));
  let filter: TrackGalleryFilter = 'all';
  function showFilters(next: TrackGalleryFilter) {
    if (next === filter) return;
    filter = next;
    for (const chip of filters) setAttributeIfChanged(chip, 'aria-pressed', String(chip.dataset.trackFilter === next));
    for (const card of cards) card.parentElement!.hidden = !matchesTrackGalleryFilter(trackId(card), next);
    // Filtering is browsing, not staging; keep the current preview and pack action.
    trackFocus.clear();
    list.scrollLeft = 0;
    browse.sync();
  }
  const availableFilters = () => browse.wide.matches && !document.body.hasAttribute('data-fold-axis');
  const syncFilterSurface = () => {
    if (!availableFilters()) {
      trackFocus.clear();
      const active = document.activeElement;
      const restoreFocus = dialog.open &&
        (active === document.body || active?.closest('.track-gallery-filters, .track-gallery-browse')) &&
        !document.querySelector('#route-map-preview[open]');
      showFilters('all');
      if (restoreFocus) (pending ?? cards.find(card => !card.disabled))?.focus({ preventScroll: true });
    }
    browse.sync();
  };
  const stopGalleryWatches = () => {
    trackFocus.clear();
    previews.stop();
    browse.close();
    browse.wide.removeEventListener('change', syncFilterSurface);
    window.removeEventListener('foldablelayoutchange', syncFilterSurface);
  };
  for (const chip of filters) chip.addEventListener('click', () => {
    if (dialog.open && availableFilters()) showFilters(chip.dataset.trackFilter as TrackGalleryFilter);
  });
  const confirm = dialog.querySelector<HTMLButtonElement>('#track-choose-confirm')!;
  const map = dialog.querySelector<HTMLElement>('#track-choose-map')!;
  const selection = dialog.querySelector<HTMLElement>('#track-choose-selection')!;
  const art = dialog.querySelector<HTMLImageElement>('#track-choose-art')!;
  const state = dialog.querySelector<HTMLElement>('#track-choose-state')!;
  const brief = dialog.querySelector<HTMLElement>('#track-choose-brief')!;
  const best = dialog.querySelector<HTMLElement>('#track-choose-best')!;
  const bestClock = best.querySelector('time')!;
  const progress = dialog.querySelector<HTMLElement>('#track-choose-pack-summary')!;
  const lockedControls = dialog.querySelectorAll<HTMLElement>(
    '#track-choose-close, .track-gallery-filters, .track-gallery-browse, .track-select, #track-choose-map, #track-choose-download-all');
  const isLocked = () => dialog.hasAttribute('data-selection-downloading');
  function lockSelection(locked: boolean): void {
    dialog.toggleAttribute('data-selection-downloading', locked);
    for (const control of lockedControls) control.inert = locked;
    if (locked) progress.focus({ preventScroll: true });
  }
  let pending: HTMLButtonElement | undefined;
  let trackToApply: string | null = null;
  let stageVersion = 0;
  const navigation = dialogNavigation(dialog, undefined, () => {
    lockSelection(false);
    const track = trackToApply;
    trackToApply = null;
    if (track !== null) applyTrack(track);
  }, () => !isLocked() || trackToApply !== null);
  setupRouteMapPreview(cards);

  function stage(card: HTMLButtonElement | undefined, showArt = dialog.open): void {
    pending = card;
    stageVersion++;
    delete confirm.dataset.confirmPending;
    const activeTrack = getTrack();
    for (const option of cards) {
      setAttributeIfChanged(option, 'aria-pressed', String(option === card));
      if (trackId(option) === activeTrack) setAttributeIfChanged(option, 'aria-current', 'true');
      else if (option.hasAttribute('aria-current')) option.removeAttribute('aria-current');
    }
    syncTrackTeaser(art, showArt ? card?.querySelector<HTMLImageElement>('.track-preview img')?.getAttribute('src') : null);
    selection.textContent = card?.querySelector('strong')?.textContent ?? '';
    state.textContent = card?.querySelector('small')?.textContent ?? '';
    if (showArt && card) {
      const briefKey = `track.note.${trackId(card)}`;
      setAttributeIfChanged(brief, 'data-i18n', briefKey);
      const description = t(briefKey);
      if (brief.textContent !== description) brief.textContent = description;
    } else {
      brief.removeAttribute('data-i18n');
      brief.textContent = '';
    }
    const record = showArt && card ? loadBests()[recordTrackId(trackId(card))] : undefined;
    best.hidden = typeof record !== 'number';
    bestClock.textContent = typeof record === 'number' ? timeString(record) : '';
    if (typeof record === 'number') bestClock.dateTime = `PT${record}S`;
    else bestClock.removeAttribute('datetime');
    const trackState = card?.dataset.trackState ?? '';
    state.dataset.trackState = trackState;
    const previewOnly = trackState === 'locked' || trackState === 'preview';
    confirm.dataset.previewOnly = String(previewOnly);
    copyRouteMap(map, card, card ? trackId(card) : '');
    confirm.disabled = !card;
    onStage(showArt && card ? trackId(card) : null);
  }
  const modeOptions = document.getElementById('lobby-mode-options')!;
  const portraitGallery = matchMedia('(min-width: 360px) and (max-width: 760px) and (min-height: 800px) and (orientation: portrait)');
  const fitPortraitModes = () => {
    if (!portraitGallery.matches || mode.getAttribute('aria-expanded') !== 'true' ||
      document.body.matches('[data-fold-axis], .airflow-active')) {
      modeOptions.style.removeProperty('--portrait-mode-gallery-max');
      return;
    }
    const available = Math.max(0, Math.floor(opener.getBoundingClientRect().top - modeOptions.getBoundingClientRect().top - 8));
    const size = `${available}px`;
    if (modeOptions.style.getPropertyValue('--portrait-mode-gallery-max') !== size)
      modeOptions.style.setProperty('--portrait-mode-gallery-max', size);
  };
  const setup = document.querySelector('.lobby-setup');
  const smallPortrait = matchMedia('(max-width: 359px) and (max-height: 699px) and (orientation: portrait), ' +
    '(width >= 360px) and (width <= 430px) and (height >= 600px) and (height <= 735px) and (orientation: portrait)');
  const shortLandscape = matchMedia('(max-height: 500px) and (orientation: landscape) and (pointer: coarse)');
  window.addEventListener('resize', fitPortraitModes, { passive: true });
  setup?.addEventListener('scroll', fitPortraitModes, { passive: true });
  const setModesExpanded = (expanded: boolean) => {
    mode.setAttribute('aria-expanded', String(expanded));
    if (!document.body.matches('[data-fold-axis], .airflow-active')) {
      const scroller = smallPortrait.matches ? setup
        : shortLandscape.matches ? document.getElementById('intro') : null;
      if (scroller) {
        scroller.scrollTop = 0;
        if (expanded) document.getElementById('mode-gallery-back')?.focus({ preventScroll: true });
      }
    }
    fitPortraitModes();
  };
  const closeModes = () => {
    setModesExpanded(false);
    mode.focus({ preventScroll: true });
  };
  document.getElementById('mode-gallery-back')!.addEventListener('click', closeModes);
  document.getElementById('mode-gallery-done')!.addEventListener('click', closeModes);
  mode.addEventListener('click', () => setModesExpanded(mode.getAttribute('aria-expanded') !== 'true'));
  const modeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('#lobby-mode-options button[data-race-mode]'));
  document.getElementById('intro')!.addEventListener('keydown', event => {
    if (dialog.open) return;
    if (event.key === 'Escape' && mode.getAttribute('aria-expanded') === 'true') {
      event.stopPropagation();
      closeModes();
      return;
    }
    const focused = document.activeElement;
    const enabled = modeButtons.filter(button => !button.disabled);
    if (focused === mode && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      if (!enabled.length) return;
      if (!enabled[0]?.getClientRects().length) setModesExpanded(true);
      const selected = enabled.find(button => button.getAttribute('aria-pressed') === 'true');
      (selected ?? enabled[event.key === 'ArrowDown' ? 0 : enabled.length - 1])?.focus();
    } else {
      const index = enabled.indexOf(focused as HTMLButtonElement);
      if (index < 0) return;
      const next = dialogTabIndex(index, enabled.length, event.key);
      if (next === null) return;
      enabled[next]?.focus();
    }
    event.preventDefault();
    event.stopPropagation();
  });
  opener.addEventListener('click', () => {
    if (dialog.open) return;
    lockSelection(false);
    const enabled = cards.filter(card => !card.disabled);
    setModesExpanded(false);
    stage(enabled.find(card => trackId(card) === getTrack()) ?? enabled[0], true);
    opener.focus({ preventScroll: true });
    navigation.open();
    previews.start();
    opener.setAttribute('aria-expanded', 'true');
    pending?.focus();
    browse.open();
    browse.wide.addEventListener('change', syncFilterSurface);
    window.addEventListener('foldablelayoutchange', syncFilterSurface);
  });
  // Keep the modal open until its history entry is popped: a rapid reopen must not
  // inherit the previous visit's asynchronous Back event and close again.
  dialog.addEventListener('close', () => {
    if (dialog.open) return; // Ignore a queued close event from the previous visit.
    lockSelection(false);
    trackToApply = null;
    stopGalleryWatches();
    showFilters('all');
    stage(cards.find(card => trackId(card) === getTrack()));
    paintSelection();
    opener.setAttribute('aria-expanded', 'false');
    // Native close restores the opener; do not steal focus from the next keyboard action.
    if (document.activeElement === document.body || dialog.contains(document.activeElement)) opener.focus({ preventScroll: true });
  });
  dialog.addEventListener('cancel', event => { event.preventDefault(); navigation.close(); });
  dialog.querySelector('#track-choose-close')!.addEventListener('click', () => navigation.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const { left, top, right, bottom } = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) navigation.close();
  });
  for (const card of cards) card.addEventListener('click', event => {
    if (isLocked()) return;
    if (pending !== card) stage(card);
    // A laptop with a mouse still accepts touch or pen; leave those gestures native.
    if (!('pointerType' in event) || !event.pointerType || event.pointerType === 'mouse')
      trackFocus.reveal(card, event.detail > 0);
  });
  dialog.addEventListener('keydown', event => {
    if (isLocked()) {
      if (event.key === 'Tab') event.preventDefault();
      return;
    }
    const enabled = cards.filter(card => !card.disabled && !card.parentElement?.hidden);
    const index = enabled.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    const next = dialogTabIndex(index, enabled.length, event.key);
    if (next === null) return;
    event.preventDefault();
    const target = enabled[next];
    if (target && !trackFocus.reveal(target)) target.focus();
  });
  confirm.addEventListener('click', async () => {
    if (!dialog.open || !pending || confirm.disabled || confirm.dataset.confirmPending === 'true') return;
    const id = trackId(pending), version = stageVersion;
    if (confirm.dataset.previewOnly !== 'true') {
      confirm.dataset.confirmPending = 'true';
      const download = downloadSelected(id);
      if (download) {
        lockSelection(true);
        paintSelection();
        const ready = await download.catch(() => false);
        if (version !== stageVersion || !dialog.open) return;
        if (!ready) {
          delete confirm.dataset.confirmPending;
          lockSelection(false);
          paintSelection();
          confirm.focus({ preventScroll: true });
          return;
        }
      } else delete confirm.dataset.confirmPending;
    }
    trackToApply = id;
    navigation.close();
  });
  return { disconnectPreviews: stopGalleryWatches };
}

const trackCard = (id: string): Element | null => chooser().querySelector(`[data-track="${id}"], [data-upcoming-track="${id}"]`);

function renderHomeMap(slot: HTMLElement, id: string, card: Element | null): void {
  if (id !== CIRCUIT_ID) { copyRouteMap(slot, card, id); return; }
  circuitHomeMap ??= createRouteMap(CIRCUIT_ID);
  syncCopiedRouteMap(slot, circuitHomeMap.element, id);
}

export function renderLobbyTrackArt(id: string): void {
  const card = trackCard(id);
  const image = document.querySelector<HTMLImageElement>('#lobby-hero-art')!;
  const thumbnail = card?.querySelector<HTMLImageElement>('.track-preview img')?.getAttribute('src');
  const still = document.querySelector<HTMLImageElement>('#race-frame-still')!;
  for (const node of [image, still]) syncTrackTeaser(node, thumbnail);
  const slot = document.querySelector<HTMLElement>('#lobby-hero-map')!;
  renderHomeMap(slot, id, card);
}

export function focusLobbyTrack(): void {
  (trackOpener().disabled ? document.getElementById('lobby-modes-toggle')! : trackOpener()).focus({ preventScroll: true });
}

/** A copied map never receives its source's relabel(); copy it again once the cards are relabelled. */
export function refreshCopiedRouteMaps(): void {
  for (const slot of document.querySelectorAll<HTMLElement>('#lobby-hero-map, #track-choose-map')) {
    const id = slot.dataset.theme;
    if (id === CIRCUIT_ID) circuitHomeMap?.relabel(getLocale());
    if (id) renderHomeMap(slot, id, trackCard(id));
  }
}
