import type { createSound } from './audio.js';
import { SKYLINE_EMBLEM_PATH, skylineWordmarkUrl } from './brand-art.ts';
import { beginWorldOpening } from './world-cinematic-frames.ts';
import { OPENING_CUES } from './cinematic-audio.ts';
import { createOpeningCutPlayback } from './cinematic-shots.ts';
import { mountCinematicCutLight } from './cinematic-cut-light.ts';
import { createOpeningWatchdog } from './cinematic-opening-clock.ts';
import type { CinematicEnd } from './cinematic-director.ts';
import { prepareHomeArrival } from './home-arrival.ts';
import { t } from './i18n.ts';
import { focusLobbyTrack } from './race-lobby-ui.ts';

const SEEN = 'skyline-rush-opening-v1';
const copy = {
  en: { title: 'Skyline Rush opening', skip: 'Skip opening' },
  'zh-TW': { title: 'Skyline Rush 開場動畫', skip: '跳過開場' },
} as const;
type OpeningSound = Pick<ReturnType<typeof createSound>, 'setOpening' | 'cue'>;
const gameCanvas = (): HTMLCanvasElement | null => document.querySelector('#world');
const motionBlock = (reduced: MediaQueryList) => {
  if (reduced.matches) return 'cinematic.replayReduced';
  if (document.body.dataset.vfxEnabled === 'false') return 'cinematic.replayEffectsOff';
  if (document.body.dataset.vfxComfort === 'true') return 'cinematic.replayComfort';
  return null;
};
const notReady = 'cinematic.replayNotReady';

/** Reuse the Home lockup without depending on artwork decoding to show the title. */
function createOpeningTitle() {
  const logo = document.createElement('strong');
  logo.hidden = true;
  logo.setAttribute('aria-hidden', 'true');
  const ns = 'http://www.w3.org/2000/svg';
  const emblem = document.createElementNS(ns, 'svg');
  emblem.setAttribute('viewBox', '0 0 38 38');
  emblem.setAttribute('fill', 'none');
  emblem.setAttribute('aria-hidden', 'true');
  const mark = document.createElementNS(ns, 'path');
  mark.setAttribute('d', SKYLINE_EMBLEM_PATH);
  mark.setAttribute('stroke', 'currentColor');
  mark.setAttribute('stroke-width', '3');
  emblem.append(mark);
  logo.append(emblem);
  const lettering = document.createElement('span');
  lettering.className = 'opening-title-lettering';
  const fallback = document.createElement('span'), rush = document.createElement('b');
  fallback.className = 'opening-title-copy';
  rush.textContent = 'RUSH';
  fallback.append('SKYLINE ', rush);
  lettering.append(fallback);
  const art = document.createElement('img');
  art.alt = '';
  art.draggable = false;
  art.decoding = 'async';
  art.addEventListener('load', () => { logo.dataset.brandArt = 'true'; }, { once: true });
  art.src = skylineWordmarkUrl('wide');
  lettering.append(art);
  logo.append(lettering);
  return logo;
}

function configureSkip(button: HTMLButtonElement, locale: keyof typeof copy) {
  button.type = 'button';
  button.setAttribute('aria-label', copy[locale].skip);
  button.setAttribute('aria-keyshortcuts', 'Escape Space');
  const hint = document.createElement('small');
  hint.id = 'opening-skip-hint';
  button.setAttribute('aria-describedby', hint.id);
  for (const [kind, key] of [['pointer', 'cinematic.skipKeys'], ['touch', 'cinematic.skipTap']]) {
    const part = document.createElement('span');
    part.className = `opening-skip-${kind}`;
    part.textContent = t(key, undefined, locale);
    hint.append(part);
  }
  button.append(copy[locale].skip, hint);
}

export function setupCinematicOpening(app: HTMLElement, sound: OpeningSound) {
  let active = false;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let seen = true;
  try { seen = localStorage.getItem(SEEN) === '1'; } catch { /* Never replay automatically when storage is blocked. */ }

  function play(settings?: HTMLDialogElement, onSettled?: () => void) {
    const reason = motionBlock(media);
    if (reason) return reason;
    const canvas = gameCanvas();
    if (active || !canvas || document.hidden || document.body.dataset.phase !== 'ready'
      || [...document.querySelectorAll('dialog[open]')].some(dialog => dialog !== settings)
      || canvas.hasAttribute('data-frame-loading')) return notReady;
    const locale = document.documentElement.lang === 'zh-TW' ? 'zh-TW' : 'en';
    const overlay = document.createElement('dialog');
    const skip = document.createElement('button');
    const paintCut = mountCinematicCutLight(overlay), cutPlayback = createOpeningCutPlayback();
    const logo = createOpeningTitle();
    const end = new AbortController();
    const options = { signal: end.signal };
    let raf = 0, fallback = 0;
    const inertBefore = app.inert;
    const finish = (reason: CinematicEnd) => {
      active = false;
      end.abort();
      cancelAnimationFrame(raf);
      window.clearTimeout(fallback);
      overlay.remove();
      app.inert = inertBefore;
      delete app.dataset.cinematicOpening;
      delete canvas.dataset.cinematicScene;
      sound.setOpening(false);
      // The film ended on the settled car: Home's controls and masthead ease in around it. Skip and cancel show Home at once.
      if (reason === 'complete' && !motionBlock(media)) {
        const reveal = prepareHomeArrival(app, document.querySelector<HTMLElement>('#startup')?.dataset.motion === 'low');
        const timing = reveal[0]?.effect?.getTiming();
        if (timing) reveal.push(app.animate([{ opacity: 0 }, { opacity: 1 }], { pseudoElement: '::before', id: 'home-arrival', duration: timing.duration, easing: timing.easing }));
        reveal.forEach(animation => animation.play());
      }
      if (document.body.dataset.phase === 'ready' && !document.hidden && !settings?.open) {
        const start = app.querySelector<HTMLButtonElement>('#start-button');
        if (start && !start.disabled) start.focus({ preventScroll: true });
        else focusLobbyTrack();
      }
      onSettled?.();
    };
    const started = performance.now();
    const watchdog = createOpeningWatchdog(started);
    const director = beginWorldOpening(canvas, started, finish);
    if (!director) return notReady;
    try {
      overlay.id = 'cinematic-opening';
      overlay.setAttribute('data-native-touch', '');
      overlay.setAttribute('aria-label', copy[locale].title);
      configureSkip(skip, locale);
      overlay.append(logo, skip);
      document.body.append(overlay);
      overlay.showModal();
      // Hand off only once the film really has a director and a live modal.
      app.inert = true;
      settings?.close();
      active = true;
      canvas.dataset.cinematicScene = '';
      app.dataset.cinematicOpening = 'true';
      skip.focus({ preventScroll: true });
      seen = true;
      try { localStorage.setItem(SEEN, '1'); } catch { /* Non-blocking. */ }
      sound.setOpening(true);
      overlay.addEventListener('click', () => director.stop('skip'), options);
      window.addEventListener('keydown', event => {
        if (event.key !== 'Escape' && event.code !== 'Space') return;
        event.preventDefault();
        event.stopImmediatePropagation();
        director.stop('skip');
      }, { ...options, capture: true });
      overlay.addEventListener('cancel', event => { event.preventDefault(); director.stop('skip'); }, options);
      canvas.addEventListener('webglcontextlost', () => director.stop('cancel'), options);
      document.addEventListener('visibilitychange', () => { if (document.hidden) director.stop('cancel'); }, options);
      window.addEventListener('pagehide', () => director.stop('cancel'), options);
      media.addEventListener('change', () => { if (motionBlock(media)) director.stop('cancel'); }, options);
      let previousShot: string | null = null;
      const reflectFrame = (now: number) => {
        if (!director.active) return;
        if (motionBlock(media)) { director.stop('cancel'); return; }
        paintCut(cutPlayback(director.presentedElapsed));
        const shot = director.shot;
        watchdog.advance(now, shot, director.progress);
        if (shot !== previousShot) {
          if (shot) {
            overlay.dataset.shot = shot;
            logo.hidden = shot !== '11-logo-reveal';
            const cue = OPENING_CUES[shot];
            if (cue) sound.cue(cue);
          }
          previousShot = shot;
        }
        raf = requestAnimationFrame(reflectFrame);
      };
      raf = requestAnimationFrame(reflectFrame);
      const guard = () => {
        if (!director.active) return;
        const remaining = watchdog.remaining(performance.now());
        if (remaining > 0) fallback = window.setTimeout(guard, remaining);
        else director.stop('cancel');
      };
      guard();
    } catch {
      director.stop('cancel');
      return notReady;
    }
    return null;
  }

  const settings = app.querySelector<HTMLDialogElement>('#settings-panel');
  const status = settings?.querySelector<HTMLElement>('#opening-replay-status');
  const clearStatus = () => {
    if (!status) return;
    delete status.dataset.i18n;
    status.textContent = '';
  };
  settings?.addEventListener('close', clearStatus);
  settings?.addEventListener('change', clearStatus);
  media.addEventListener('change', clearStatus);
  settings?.querySelector('#replay-cinematic-opening')?.addEventListener('click', () => {
    if (!settings.open) return;
    const reason = play(settings);
    if (!status || !reason || !settings.open) return;
    status.dataset.i18n = reason;
    status.textContent = t(reason);
    status.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  });
  return {
    pending: () => !seen,
    firstVisit: (onSettled?: () => void) => !seen && play(undefined, onSettled) === null,
  };
}
