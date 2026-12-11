import { dialogNavigation } from './dialog-navigation.ts';
import { formatNumber, getLocale, onLocaleChange, t, trackName } from './i18n.ts';
import { RACE_TRACKS, raceTrack } from './race-tracks.ts';
import { UPCOMING_TRACKS, isUpcomingTrack } from './upcoming-tracks.ts';

/** A finite pause preview is an overview, not an overlaid live navigation map. */
export function preparePausedRouteOverview(overview: SVGElement): void {
  overview.querySelectorAll('.route-travelled, .route-driver, .route-player-pointer, .route-navigation-travelled').forEach(node => node.remove());
  if (!overview.hasAttribute('data-streaming')) {
    overview.querySelectorAll('.route-nearby').forEach(node => node.remove());
    overview.removeAttribute('data-minimap-scope');
    overview.setAttribute('viewBox', '0 0 100 100');
  }
}

export function setupRouteMapPreview(cards: readonly HTMLButtonElement[]): void {
  const dialog = document.querySelector<HTMLDialogElement>('#route-map-preview')!;
  const title = dialog.querySelector<HTMLElement>('h2')!;
  const close = dialog.querySelector<HTMLButtonElement>('button')!;
  const art = dialog.querySelector<HTMLImageElement>('.route-preview-art')!;
  const kicker = dialog.querySelector<HTMLElement>('.route-preview-kicker')!;
  const distance = dialog.querySelector<HTMLElement>('.route-preview-distance')!;
  const map = dialog.querySelector<HTMLElement>('.route-preview-map')!;
  const key = dialog.querySelector<HTMLElement>('.route-preview-key')!;
  const navigation = dialogNavigation(dialog);
  let origin: HTMLButtonElement | undefined;
  const triggers: { button: HTMLButtonElement; id?: string }[] = [];
  function relabel(): void {
    close.setAttribute('aria-label', t('route.zoomClose'));
    for (const { button, id } of triggers) {
      if (button.id === 'pause-route-map') continue; // Its visible localized label describes finite or streaming routes.
      const label = id ? t('route.zoomTrack', { name: trackName(id, getLocale()) }) : t('route.zoom');
      button.setAttribute('aria-label', label);
      button.title = label;
    }
    const id = map.dataset.theme;
    if (!id) return;
    title.textContent = trackName(id, getLocale());
    const streaming = !!map.querySelector('svg[data-streaming]');
    kicker.textContent = t(streaming ? 'route.previewSegment' : 'route.previewDetails');
    const length = streaming ? undefined : (raceTrack(id) ?? (isUpcomingTrack(id) ? UPCOMING_TRACKS[id] : null))?.length;
    distance.hidden = !length;
    distance.textContent = length ? formatNumber(length / 1000, { style: 'unit', unit: 'kilometer', maximumFractionDigits: 1 }) : '';
  }
  function bind(button: HTMLButtonElement, source: HTMLElement, id?: string): void {
    triggers.push({ button, id });
    button.addEventListener('click', () => {
      const svg = source.querySelector('svg');
      if (!svg || dialog.open) return;
      origin = button;
      map.dataset.theme = source.dataset.theme ?? id ?? '';
      dialog.dataset.theme = map.dataset.theme;
      key.hidden = map.dataset.theme !== 'tokyo';
      const overview = svg.cloneNode(true) as SVGElement;
      // Pause uses the same live route geometry, without misleading frozen racing markers.
      if (source.id === 'race-route-map') {
        preparePausedRouteOverview(overview);
      }
      map.replaceChildren(overview);
      const theme = map.dataset.theme;
      const image = overview.hasAttribute('data-streaming') ? null : isUpcomingTrack(theme) ? UPCOMING_TRACKS[theme].image
        : Object.hasOwn(RACE_TRACKS, theme) ? `track-teasers/${theme}.jpg` : null;
      art.hidden = !image;
      if (image) art.src = import.meta.env.BASE_URL + image;
      else art.removeAttribute('src');
      relabel();
      navigation.open();
      close.focus();
    });
  }
  for (const id of ['lobby-hero-map', 'track-choose-map']) {
    const button = document.getElementById(id) as HTMLButtonElement;
    bind(button, button);
  }
  bind(document.getElementById('pause-route-map') as HTMLButtonElement, document.getElementById('race-route-map')!);
  for (const card of cards) {
    const source = card.querySelector<HTMLElement>('.track-route-map');
    if (!source) continue;
    const id = card.dataset.track ?? card.dataset.upcomingTrack ?? '';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'route-preview-trigger route-card-preview';
    button.dataset.routePreviewFor = id;
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', dialog.id);
    card.after(button);
    bind(button, source, id);
  }
  close.addEventListener('click', () => navigation.close(true));
  dialog.addEventListener('cancel', event => { event.preventDefault(); navigation.close(true); });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) navigation.close(true);
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return; // A reopened preview owns the new SVG and trigger.
    map.replaceChildren();
    delete map.dataset.theme;
    art.hidden = true;
    art.removeAttribute('src');
    const trigger = origin;
    origin = undefined;
    if (document.activeElement === document.body || dialog.contains(document.activeElement)) trigger?.focus({ preventScroll: true });
  });
  relabel();
  onLocaleChange(relabel);
}
