import { dialogNavigation } from './dialog-navigation.ts';
import { getLocale, onLocaleChange, t, trackName } from './i18n.ts';

const tokyoKey = [
  ['shortcut', 'route.tokyoShortcuts'],
  ['charge', 'route.tokyoCharge'],
  ['tower', 'route.tokyoTower'],
] as const;

export function setupRouteMapPreview(cards: readonly HTMLButtonElement[]): void {
  const dialog = document.createElement('dialog');
  dialog.id = 'route-map-preview';
  dialog.setAttribute('aria-labelledby', 'route-preview-title');
  dialog.innerHTML = '<header><h2 id="route-preview-title"></h2><button type="button" class="route-preview-close">×</button></header>' +
    '<div class="track-route-map route-preview-map" aria-hidden="true"></div>' +
    '<ul class="route-preview-key" hidden>' + tokyoKey.map(([kind]) =>
      `<li class="route-preview-key-${kind}"><span aria-hidden="true"></span><span class="route-preview-key-label"></span></li>`).join('') + '</ul>';
  document.body.append(dialog);
  const title = dialog.querySelector<HTMLElement>('h2')!;
  const close = dialog.querySelector<HTMLButtonElement>('button')!;
  const map = dialog.querySelector<HTMLElement>('.route-preview-map')!;
  const key = dialog.querySelector<HTMLElement>('.route-preview-key')!;
  const keyLabels = key.querySelectorAll<HTMLElement>('.route-preview-key-label');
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
    if (map.dataset.theme) title.textContent = trackName(map.dataset.theme, getLocale());
    tokyoKey.forEach(([, copy], i) => { keyLabels[i]!.textContent = t(copy); });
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
        overview.querySelectorAll('.route-travelled, .route-driver, .route-player-pointer').forEach(node => node.remove());
        overview.setAttribute('viewBox', '0 0 100 100');
      }
      map.replaceChildren(overview);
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
    map.replaceChildren();
    origin?.focus({ preventScroll: true });
  });
  relabel();
  onLocaleChange(relabel);
}
