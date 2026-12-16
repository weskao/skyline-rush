import { raceTrack, RACE_TRACKS } from './race-tracks.ts';
import { getLocale, trackName } from './i18n.ts';
import { isUpcomingTrack, UPCOMING_TRACKS, upcomingTrackName } from './upcoming-tracks.ts';
import { createLoadingRail } from './loading-progress.ts';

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
  const rail = createLoadingRail(fill, .06);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current: string | null = null, pending: string | null = null, shownAt = 0;
  let raceCover: string | null = null;
  let restoreFocus: HTMLElement | null = null;
  let showTimer: ReturnType<typeof setTimeout> | undefined, giveUpTimer: ReturnType<typeof setTimeout> | undefined;
  let leaveTimer: ReturnType<typeof setTimeout> | undefined;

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
    if (root.hidden) {
      restoreFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      shownAt = performance.now();
    }
    root.dataset.state = 'in';
    root.hidden = false;
    root.setAttribute('aria-busy', 'true');
    root.focus({ preventScroll: true });
    // A visual ceiling only: the rail reaches 100% when the first frame is really painted.
    if (reduced.matches) rail.advance(.6);
    else rail.advance(.88, { duration: 3600, easing: 'cubic-bezier(.22,.7,.3,1)' });
  }

  function leave(ready: boolean): void {
    const copy = COPY[getLocale() === 'zh-TW' ? 'zh-TW' : 'en'];
    root.removeAttribute('aria-busy');
    if (ready) {
      status.textContent = copy.done;
      rail.advance(1);
    } else rail.advance(0);
    root.dataset.state = 'out';
    leaveTimer = setTimeout(hide, LEAVE_MS);
  }

  function hide(): void {
    if (document.activeElement === root && restoreFocus?.isConnected) restoreFocus.focus({ preventScroll: true });
    restoreFocus = null;
    root.hidden = true;
    raceCover = null;
    rail.reset();
    root.removeAttribute('aria-busy');
  }

  function end(id: string, ready = true): void {
    if (pending !== id) return;
    pending = null;
    clearTimeout(showTimer); clearTimeout(giveUpTimer);
    if (root.hidden) {
      if (raceCover === id) raceCover = null;
      return; // finished before the delay: nothing was ever shown
    }
    leaveTimer = setTimeout(() => leave(ready), Math.max(0, MIN_VISIBLE_MS - (performance.now() - shownAt)));
  }

  function cancelPending(): void {
    pending = null;
    clearTimeout(showTimer); clearTimeout(giveUpTimer); clearTimeout(leaveTimer);
    giveUpTimer = undefined;
  }

  function clear(): void {
    cancelPending();
    hide();
  }

  function replacePending(): void {
    cancelPending();
    if (!root.hidden && root.dataset.state === 'out') hide();
  }

  function awaitPoster(id: string, poster: HTMLImageElement): void {
    const scheduled = giveUpTimer;
    void poster.decode().then(
      () => { if (giveUpTimer === scheduled) end(id); },
      () => { if (giveUpTimer === scheduled) end(id, false); },
    );
  }

  function cover(id: string, race: boolean): boolean {
    if (id === current || !document.querySelector('#startup[hidden]')) return false;
    replacePending();
    pending = id;
    raceCover = race ? id : null;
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
  // A race frame that waits hides the canvas behind a bare still; cover it in that same task, never after a
  // timer that a long scene-attach or shader-warmup frame can starve.
  canvas.addEventListener('skyline:frame-wait', () => {
    if (raceCover !== null && pending === raceCover && root.hidden) { clearTimeout(showTimer); show(raceCover); }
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
    /** Entering a race needs its own grid frame even when Home already painted this map. */
    observeRaceGrid(race: { trackId: string; phase: string },
      frames: { raceFramePending(state: typeof race): boolean; raceGridPending(state: typeof race): boolean },
      allowCover: boolean): boolean {
      const countdown = race.phase === 'countdown';
      if (allowCover && (countdown || race.phase === 'racing') && frames.raceGridPending(race) &&
        raceCover === null && document.querySelector('#startup[hidden]')) {
        replacePending();
        const id = race.trackId;
        pending = raceCover = id;
        // Only a view still on screen gets the grace period; an already hidden one is covered at once.
        if (root.hidden && !canvas.hasAttribute('data-frame-loading')) showTimer = setTimeout(() => show(id), SHOW_AFTER_MS);
        else show(id);
      }
      return countdown && frames.raceFramePending(race);
    },
    get raceCovered(): boolean { return raceCover !== null && !root.hidden; },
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
        else if (fallback) awaitPoster(id, fallback);
        return;
      }
      replacePending();
      const cached = fallback?.complete && fallback.naturalWidth > 0;
      if (!document.querySelector('#startup[hidden]') || (root.hidden && cached)) return;
      pending = id;
      if (root.hidden) showTimer = setTimeout(() => show(id), SHOW_AFTER_MS);
      else show(id);
      if (cached) { end(id); return; }
      giveUpTimer = setTimeout(() => end(id, false), GIVE_UP_MS);
      // Poster-only previews don't publish WebGL frames. Use the matching image instead.
      if (fallback) awaitPoster(id, fallback);
    },
  };
}
