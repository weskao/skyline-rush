import { raceTrack, RACE_TRACKS } from './race-tracks.ts';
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

/** One hand-off for route changes from Home or an active race session. */
export function setupTrackLoading() {
  const root = document.querySelector<HTMLElement>('#track-loading')!;
  const canvas = document.querySelector<HTMLCanvasElement>('#world')!;
  const part = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const [kicker, name, meta, fill, status] = ['.track-loading-kicker', '.track-loading-name',
    '.track-loading-meta', '.track-loading-fill', '.track-loading-status'].map(selector => part(selector));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current: string | null = null, pending: string | null = null, shownAt = 0;
  let raceCover: string | null = null;
  let restoreFocus: HTMLElement | null = null;
  let showTimer: ReturnType<typeof setTimeout> | undefined, giveUpTimer: ReturnType<typeof setTimeout> | undefined;
  let leaveTimer: ReturnType<typeof setTimeout> | undefined, fillAnimation: Animation | undefined;

  function trackInfo(id: string): { title: string; length: number; art: string } {
    const base = import.meta.env?.BASE_URL ?? '/';
    if (isUpcomingTrack(id)) return { title: upcomingTrackName(id, getLocale()), length: UPCOMING_TRACKS[id].length, art: base + UPCOMING_TRACKS[id].image };
    return { title: trackName(id, getLocale()), length: raceTrack(id)?.length ?? 0,
      art: Object.hasOwn(RACE_TRACKS, id) ? `${base}track-teasers/${id}.jpg` : '' };
  }

  function show(id: string): void {
    const copy = COPY[getLocale() === 'zh-TW' ? 'zh-TW' : 'en'], info = trackInfo(id);
    root.style.setProperty('--track-loading-art', info.art ? `url("${info.art}")` : 'none');
    kicker.textContent = copy.kicker;
    name.textContent = info.title;
    meta.textContent = info.length ? `${info.length / 1000} KM` : '';
    status.textContent = copy.status + '…';
    root.dataset.state = 'in';
    root.hidden = false;
    root.setAttribute('aria-busy', 'true');
    restoreFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    root.focus({ preventScroll: true });
    shownAt = performance.now();
    // A visual ceiling only: the rail reaches 100% when the first frame is really painted.
    fillAnimation = reduced.matches ? undefined : fill.animate([{ transform: 'scaleX(.06)' }, { transform: 'scaleX(.88)' }],
      { duration: 3600, easing: 'cubic-bezier(.22,.7,.3,1)', fill: 'forwards' });
    if (reduced.matches) fill.style.transform = 'scaleX(.6)';
  }

  function leave(ready: boolean): void {
    const copy = COPY[getLocale() === 'zh-TW' ? 'zh-TW' : 'en'];
    const rendered = parseFloat(getComputedStyle(fill).transform.slice(7));
    fillAnimation?.cancel();
    root.removeAttribute('aria-busy');
    if (ready) {
      status.textContent = copy.done;
      if (reduced.matches) fill.style.transform = 'scaleX(1)';
      else fillAnimation = fill.animate([{ transform: `scaleX(${Number.isFinite(rendered) ? rendered : .88})` }, { transform: 'scaleX(1)' }],
        { duration: 160, easing: 'ease-out', fill: 'forwards' });
    }
    root.dataset.state = 'out';
    leaveTimer = setTimeout(hide, LEAVE_MS);
  }

  function hide(): void {
    if (document.activeElement === root && restoreFocus?.isConnected) restoreFocus.focus({ preventScroll: true });
    restoreFocus = null;
    root.hidden = true;
    raceCover = null;
    fillAnimation?.cancel();
    fill.style.transform = '';
    root.removeAttribute('aria-busy');
  }

  function end(id: string, ready = true): void {
    if (pending !== id) return;
    pending = null;
    clearTimeout(showTimer); clearTimeout(giveUpTimer);
    if (root.hidden) return; // finished before the delay: nothing was ever shown
    leaveTimer = setTimeout(() => leave(ready), Math.max(0, MIN_VISIBLE_MS - (performance.now() - shownAt)));
  }

  function clear(): void {
    pending = null;
    clearTimeout(showTimer); clearTimeout(giveUpTimer); clearTimeout(leaveTimer);
    hide();
  }

  function cover(id: string, race: boolean): boolean {
    if (id === current || !document.querySelector('#startup[hidden]')) return false;
    clear();
    pending = id;
    if (race) raceCover = id;
    show(id);
    if (!race) giveUpTimer = setTimeout(() => end(id, false), GIVE_UP_MS);
    return true;
  }

  canvas.addEventListener('skyline:showcase-frame', event => {
    if (raceCover === null) end((event as CustomEvent<string>).detail);
  });
  canvas.addEventListener('skyline:race-grid-frame', event => {
    if (raceCover !== null) end((event as CustomEvent<string>).detail);
  });
  return {
    /** A confirmed chooser pick: cover Home before the chooser's exit reveals it, so Home never flashes the old map. */
    cover(id: string): void { cover(id, false); },
    async coverRace(id: string, stillCurrent: () => boolean): Promise<boolean> {
      if (!cover(id, true)) return false;
      // Paint the opaque cover before building the incoming race and warming its scene.
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      if (raceCover !== id) return false;
      if (stillCurrent()) return true;
      clear();
      return false;
    },
    get raceCovered(): boolean { return raceCover !== null; },
    coversPreviousRace(id: string): boolean { return raceCover !== null && raceCover !== id; },
    releaseRaceCover(): void { if (raceCover !== null) clear(); },
    observe(id: string, home: boolean, fallback?: HTMLImageElement): void {
      const changed = current !== null && current !== id;
      current = id;
      if (!home && raceCover === id) return;
      if (!home) { clear(); return; }
      if (raceCover !== null) clear();
      // initial boot is owned by startup; same route never flashes; a cover the route did not follow is released
      if (!changed) { if (pending !== null && pending !== id) end(pending, false); return; }
      if (pending === id && !root.hidden) { // already covered at confirm: wait for this route's own frame or poster
        if (fallback?.complete && fallback.naturalWidth > 0) end(id);
        else if (fallback) void fallback.decode().then(() => end(id), () => end(id, false));
        return;
      }
      clear();
      if (!document.querySelector('#startup[hidden]') || (fallback?.complete && fallback.naturalWidth > 0)) return;
      pending = id;
      const scheduled = showTimer = setTimeout(() => show(id), SHOW_AFTER_MS);
      giveUpTimer = setTimeout(() => end(id, false), GIVE_UP_MS);
      // Poster-only previews don't publish WebGL frames. Use the matching image instead.
      if (fallback) void fallback.decode().then(
        () => { if (showTimer === scheduled) end(id); },
        () => { if (showTimer === scheduled) end(id, false); },
      );
    },
  };
}
