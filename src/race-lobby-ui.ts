import { closeModeGallery, modeGalleryOpen } from './race-mode-gallery-ui.ts';
import { publishRacePrestart } from './race-prestart.ts';
import { dialogNavigation, dialogTabIndex } from './dialog-navigation.ts';
import { getLocale, t } from './i18n.ts';
import { CIRCUIT_ID } from './circuit-track.ts';
import { createRouteMap } from './route-map.ts';
import { setupRouteMapPreview } from './route-map-preview.ts';
import { syncTrackTeaser } from './track-teaser.ts';
import { matchesTrackGalleryFilter, type TrackGalleryFilter } from './track-gallery-filters.ts';
import { setAttributeIfChanged, setHiddenIfChanged, setTextIfChanged } from './hud-dom.ts';
import { setupTrackGalleryFocus } from './track-gallery-focus.ts';
import { TRACK_POSTER_SHELF } from './track-gallery-layout.ts';
import { loadBests } from './history-achievements.ts';
import { recordTrackId } from './record-layout.ts';
import { timeString } from './time-format.ts';
import { calmMenuMotion, menuReturnFrames, menuReturnOptions } from './menu-motion.ts';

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

// Keep browsing separate from staging; arrow availability follows the real scroll range.
function setupTrackGalleryBrowse(
  dialog: HTMLDialogElement, list: HTMLElement, wide: MediaQueryList, browseBy: (direction: number) => void,
) {
  const prev = dialog.querySelector<HTMLButtonElement>('#track-gallery-prev')!;
  const next = dialog.querySelector<HTMLButtonElement>('#track-gallery-next')!;
  const setReachable = (arrow: HTMLButtonElement, reachable: boolean) => {
    const focused = document.activeElement === arrow;
    setAttributeIfChanged(arrow, 'aria-disabled', String(!reachable));
    const tabIndex = reachable ? 0 : -1;
    if (arrow.tabIndex !== tabIndex) arrow.tabIndex = tabIndex;
    if (reachable || !focused) return;
    // The disappearing arrow must not take focus with it. Move to a visible
    // poster on its side of the rail, without staging it or scrolling again.
    const viewport = list.getBoundingClientRect();
    const posters = Array.from(list.querySelectorAll<HTMLButtonElement>('.track-card-select:not(:disabled)'));
    if (arrow === next) posters.reverse();
    const visible = posters.find(poster => {
      const bounds = poster.getBoundingClientRect();
      return bounds.width > 0 && bounds.left >= viewport.left - 1 && bounds.right <= viewport.right + 1;
    });
    (visible ?? dialog.querySelector<HTMLButtonElement>('#track-choose-close'))?.focus({ preventScroll: true });
  };
  const sync = () => {
    if (!wide.matches || document.body.hasAttribute('data-fold-axis')) return;
    const left = list.scrollLeft;
    const remaining = list.scrollWidth - list.clientWidth - left;
    setReachable(prev, left > 1);
    setReachable(next, remaining > 1);
  };
  const settleWidth = (event: TransitionEvent) => {
    if (event.propertyName === 'inline-size') sync();
  };
  for (const [button, direction] of [[prev, -1], [next, 1]] as const) {
    button.addEventListener('click', () => {
      if (!dialog.open || button.getAttribute('aria-disabled') === 'true') return;
      browseBy(direction);
      sync();
    });
  }
  return {
    sync,
    open() {
      list.addEventListener('scroll', sync, { passive: true });
      list.addEventListener('transitionend', settleWidth);
      window.addEventListener('resize', sync);
      sync();
    },
    close() {
      list.removeEventListener('scroll', sync);
      list.removeEventListener('transitionend', settleWidth);
      window.removeEventListener('resize', sync);
    },
  };
}

/** Close Home-only controls before a race can leave them covering its return path. */
export function publishRacePhase(phase: string): void {
  if (phase !== 'ready' && document.body.dataset.phase === 'ready') {
    closeModeGallery(false);
  }
  document.body.dataset.phase = phase;
  publishRacePrestart(phase);
}

export function setupLobbyPickers(applyTrack: (id: string) => void, getTrack: () => string, onStage: (id: string | null) => void = () => {}, downloadSelected: (id: string) => Promise<boolean> | null = () => null, paintSelection = () => {}, coverTrack: (id: string) => void = () => {}) {
  const opener = trackOpener();
  const dialog = chooser();
  const list = dialog.querySelector<HTMLElement>('.track-select')!;
  const previews = createTrackPreviewVisibility(list);
  const wide = window.matchMedia(TRACK_POSTER_SHELF);
  const trackFocus = setupTrackGalleryFocus(dialog, list, wide);
  const browse = setupTrackGalleryBrowse(dialog, list, wide, trackFocus.browse);
  const cards = Array.from(dialog.querySelectorAll<HTMLButtonElement>('.track-card-select'));
  const filters = Array.from(dialog.querySelectorAll<HTMLButtonElement>('[data-track-filter]'));
  let filter: TrackGalleryFilter = 'all';
  let pending: HTMLButtonElement | undefined;
  const availableFilters = () => wide.matches && !document.body.hasAttribute('data-fold-axis');
  function showFilters(next: TrackGalleryFilter) {
    if (next === filter) return;
    filter = next;
    const restore = dialog.open && availableFilters();
    dialog.toggleAttribute('data-track-filter-restoring', restore);
    for (const chip of filters) setAttributeIfChanged(chip, 'aria-pressed', String(chip.dataset.trackFilter === next));
    for (const card of cards) card.parentElement!.hidden = !matchesTrackGalleryFilter(trackId(card), next);
    // Filtering never stages a different course or replays a selection effect.
    trackFocus.clear();
    list.scrollLeft = 0;
    if (pending) {
      delete pending.dataset.trackRim;
      if (restore && !pending.parentElement?.hidden) trackFocus.restore(pending);
    }
    browse.sync();
    dialog.removeAttribute('data-track-filter-restoring');
  }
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
    for (const card of cards) delete card.dataset.trackRim;
    previews.stop();
    browse.close();
    wide.removeEventListener('change', syncFilterSurface);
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
  let trackToApply: string | null = null;
  let stageVersion = 0;
  let bests: ReturnType<typeof loadBests> = {};
  const navigation = dialogNavigation(dialog, undefined, () => {
    lockSelection(false);
    const track = trackToApply;
    trackToApply = null;
    if (track !== null) applyTrack(track);
  }, () => !isLocked() || trackToApply !== null);
  const leaveChooser = () => {
    if (!dialog.open || dialog.hasAttribute('data-menu-leaving') || (isLocked() && trackToApply === null)) return;
    if (calmMenuMotion()) { navigation.close(); return; }
    dialog.dataset.menuLeaving = '';
    navigation.leave(menuReturnFrames(dialog), menuReturnOptions(), true);
  };
  for (const type of ['click', 'keydown']) dialog.addEventListener(type, event => {
    if (dialog.hasAttribute('data-menu-leaving')) { event.preventDefault(); event.stopImmediatePropagation(); }
  }, true);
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
    setTextIfChanged(selection, card?.querySelector('strong')?.textContent ?? '');
    setTextIfChanged(state, card?.querySelector('small')?.textContent ?? '');
    if (showArt && card) {
      const briefKey = `track.note.${trackId(card)}`;
      setAttributeIfChanged(brief, 'data-i18n', briefKey);
      const description = t(briefKey);
      if (brief.textContent !== description) brief.textContent = description;
    } else {
      brief.removeAttribute('data-i18n');
      brief.textContent = '';
    }
    const record = showArt && card ? bests[recordTrackId(trackId(card))] : undefined;
    setHiddenIfChanged(best, typeof record !== 'number');
    setTextIfChanged(bestClock, typeof record === 'number' ? timeString(record) : '');
    if (typeof record === 'number') setAttributeIfChanged(bestClock, 'datetime', `PT${record}S`);
    else bestClock.removeAttribute('datetime');
    const trackState = card?.dataset.trackState ?? '';
    state.dataset.trackState = trackState;
    const previewOnly = trackState === 'locked' || trackState === 'preview';
    confirm.dataset.previewOnly = String(previewOnly);
    copyRouteMap(map, card, card ? trackId(card) : '');
    confirm.disabled = !card;
    onStage(showArt && card ? trackId(card) : null);
  }
  opener.addEventListener('click', () => {
    if (dialog.open || modeGalleryOpen()) return;
    lockSelection(false);
    const enabled = cards.filter(card => !card.disabled);
    bests = loadBests();
    stage(enabled.find(card => trackId(card) === getTrack()) ?? enabled[0], true);
    // Set the poster composition while the dialog is hidden, so opening starts
    // at the final width/crop without replaying selection or scroll motion.
    if (pending) trackFocus.expand(pending, true);
    opener.focus({ preventScroll: true });
    navigation.open();
    previews.start();
    opener.setAttribute('aria-expanded', 'true');
    // Open on the staged poster already centered and focused; no glide, no native focus scroll.
    if (pending && !trackFocus.present(pending)) pending.focus();
    browse.open();
    wide.addEventListener('change', syncFilterSurface);
    window.addEventListener('foldablelayoutchange', syncFilterSurface);
  });
  // Keep the modal open until its history entry is popped: a rapid reopen must not
  // inherit the previous visit's asynchronous Back event and close again.
  dialog.addEventListener('close', () => {
    if (dialog.open) return; // Ignore a queued close event from the previous visit.
    delete dialog.dataset.menuLeaving;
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
  dialog.addEventListener('cancel', event => { event.preventDefault(); leaveChooser(); });
  dialog.querySelector('#track-choose-close')!.addEventListener('click', leaveChooser);
  for (const card of cards) card.addEventListener('click', event => {
    if (!dialog.open || isLocked() || card.disabled || card.parentElement?.hidden) return;
    // A laptop with a mouse still accepts touch or pen; their card geometry and scrolling stay native.
    const mouseOrKeyboard = !('pointerType' in event) || !event.pointerType || event.pointerType === 'mouse';
    const changed = pending !== card;
    card.dataset.trackRim = card.dataset.trackRim === 'a' ? 'b' : 'a';
    const expanded = trackFocus.expand(card, mouseOrKeyboard);
    if (changed) stage(card);
    if (mouseOrKeyboard) trackFocus.reveal(card, changed || expanded ? 'center' : 'nearest', true, expanded);
    browse.sync();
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
    const anchor = event.key === 'Home' ? 'first' : event.key === 'End' ? 'last' : 'nearest';
    // Don't wrap across a long off-screen shelf when the player keeps holding a directional key.
    const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown';
    if (anchor === 'nearest' && (forward ? next < index : next > index)) return;
    const target = enabled[next];
    if (target && !trackFocus.reveal(target, anchor)) target.focus();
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
    coverTrack(id);
    leaveChooser();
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
