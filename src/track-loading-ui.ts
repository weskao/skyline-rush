import { RACE_TRACKS } from './game.js';
import { getLocale, trackName } from './i18n.ts';
import { isUpcomingTrack, UPCOMING_TRACKS, upcomingTrackName } from './upcoming-tracks.ts';

const SHOW_AFTER_MS = 140; // a quick switch never flashes the screen
const MIN_VISIBLE_MS = 650; // once shown it stays long enough to read
const GIVE_UP_MS = 5000; // an id whose first frame never arrives must not hold Home
const LEAVE_MS = 220;
const COPY = {
  en: { kicker: 'LOADING TRACK', status: 'Preparing scenery', done: 'Ready' },
  'zh-TW': { kicker: '載入賽道', status: '準備場景中', done: '準備完成' },
} as const;

/** Wraps the confirm-time track switch: a different track shows the loading screen first. */
export function withTrackLoading(apply: (id: string) => void, current: () => string): (id: string) => void {
  const loading = setupTrackLoading();
  return id => { if (id !== current()) loading.begin(id); apply(id); };
}

/** Full-screen hand-off between confirming a track and its first painted Home frame. */
function setupTrackLoading() {
  const root = document.querySelector<HTMLElement>('#track-loading')!;
  const canvas = document.querySelector<HTMLCanvasElement>('#world')!;
  const part = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const [kicker, name, meta, fill, status] = ['.track-loading-kicker', '.track-loading-name',
    '.track-loading-meta', '.track-loading-fill', '.track-loading-status'].map(selector => part(selector));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let pending: string | null = null, shownAt = 0;
  let showTimer: ReturnType<typeof setTimeout> | undefined, giveUpTimer: ReturnType<typeof setTimeout> | undefined;
  let leaveTimer: ReturnType<typeof setTimeout> | undefined, fillAnimation: Animation | undefined;

  function trackInfo(id: string): { title: string; length: number; art: string } {
    const base = import.meta.env.BASE_URL;
    if (isUpcomingTrack(id)) return { title: upcomingTrackName(id, getLocale()), length: UPCOMING_TRACKS[id].length, art: base + UPCOMING_TRACKS[id].image };
    return { title: trackName(id, getLocale()), length: RACE_TRACKS[id]?.length ?? 0, art: `${base}track-teasers/${id}.jpg` };
  }

  function show(id: string): void {
    const copy = COPY[getLocale() === 'zh-TW' ? 'zh-TW' : 'en'], info = trackInfo(id);
    root.style.setProperty('--track-loading-art', `url("${info.art}")`);
    kicker.textContent = copy.kicker;
    name.textContent = info.title;
    meta.textContent = info.length ? `${info.length / 1000} KM` : '';
    status.textContent = copy.status + '…';
    root.dataset.state = 'in';
    root.hidden = false;
    root.setAttribute('aria-busy', 'true');
    root.focus({ preventScroll: true });
    shownAt = performance.now();
    // A visual ceiling only: the rail reaches 100% when the first frame is really painted.
    fillAnimation = reduced.matches ? undefined : fill.animate([{ transform: 'scaleX(.06)' }, { transform: 'scaleX(.88)' }],
      { duration: 3600, easing: 'cubic-bezier(.22,.7,.3,1)', fill: 'forwards' });
    if (reduced.matches) fill.style.transform = 'scaleX(.6)';
  }

  function leave(): void {
    const copy = COPY[getLocale() === 'zh-TW' ? 'zh-TW' : 'en'];
    const rendered = parseFloat(getComputedStyle(fill).transform.slice(7));
    fillAnimation?.cancel();
    status.textContent = copy.done;
    root.removeAttribute('aria-busy');
    if (reduced.matches) fill.style.transform = 'scaleX(1)';
    else fillAnimation = fill.animate([{ transform: `scaleX(${Number.isFinite(rendered) ? rendered : .88})` }, { transform: 'scaleX(1)' }],
      { duration: 160, easing: 'ease-out', fill: 'forwards' });
    root.dataset.state = 'out';
    leaveTimer = setTimeout(() => { root.hidden = true; fillAnimation?.cancel(); fill.style.transform = ''; }, LEAVE_MS);
  }

  function end(id: string): void {
    if (pending !== id) return;
    pending = null;
    clearTimeout(showTimer); clearTimeout(giveUpTimer);
    if (root.hidden) return; // finished before the delay: nothing was ever shown
    leaveTimer = setTimeout(leave, Math.max(0, MIN_VISIBLE_MS - (performance.now() - shownAt)));
  }

  canvas.addEventListener('skyline:showcase-frame', event => end((event as CustomEvent<string>).detail));
  return {
    /** Call when a different track is about to be applied; a newer call replaces an older one. */
    begin(id: string): void {
      clearTimeout(showTimer); clearTimeout(giveUpTimer); clearTimeout(leaveTimer);
      fillAnimation?.cancel();
      root.hidden = true;
      pending = id;
      showTimer = setTimeout(() => show(id), SHOW_AFTER_MS);
      giveUpTimer = setTimeout(() => end(id), GIVE_UP_MS);
    },
  };
}
