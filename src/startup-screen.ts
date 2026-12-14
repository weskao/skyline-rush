import { createSound } from './audio.js';
import { startOpeningAudio } from './startup-audio.ts';
import { trackInteractionCues } from './ui-click-audio.ts';
import { readInitialDeviceVisuals } from './device-quality.ts';
import { resolveInitialLocale } from './locale-preference.ts';
import { refreshFoldableViewport } from './foldable-viewport.ts';
import { prepareHomeArrival } from './home-arrival.ts';
import type { StartupTrackReport } from './startup-track-pack.ts';
import { STARTUP_PROGRESS, advanceSegment, easingCss, type ProgressSegment } from './startup-progress.ts';

const COPY = {
  en: {
    tagline: 'Beyond the road',
    steps: ['Loading game', 'Building lobby', 'Preparing 3D scene'],
    complete: 'Ready to race',
    enter: 'Enter game',
    retry: 'Retry',
    music: 'Play opening music',
    module: 'Game files could not be loaded.',
    renderer: 'The 3D scene could not start. Check WebGL and try again.',
    track: 'The selected track could not be prepared. Check your connection and retry.',
    trackSteps: { checking: 'Checking track assets', downloading: 'Downloading track assets', updating: 'Updating track assets', verifying: 'Verifying track assets' },
  },
  'zh-TW': {
    tagline: '駛出公路，飛向天際',
    steps: ['載入遊戲', '建立大廳', '準備 3D 場景'],
    complete: '準備就緒',
    enter: '進入遊戲',
    retry: '重試',
    music: '播放開場音樂',
    module: '遊戲檔案載入失敗。',
    renderer: '無法啟動 3D 場景。請確認 WebGL 可用後重試。',
    track: '無法準備目前賽道素材。請確認網路連線後重試。',
    trackSteps: { checking: '檢查賽道素材', downloading: '下載賽道素材', updating: '更新賽道素材', verifying: '驗證賽道素材' },
  },
} as const;

function setupStartup() {
  const app = document.querySelector<HTMLElement>('#app')!;
  const root = document.querySelector<HTMLElement>('#startup')!;
  const progress = root.querySelector<HTMLElement>('#startup-progress')!;
  const fill = root.querySelector<HTMLElement>('#startup-fill')!;
  const status = root.querySelector<HTMLElement>('#startup-status')!;
  const error = root.querySelector<HTMLElement>('#startup-error')!;
  const enter = root.querySelector<HTMLButtonElement>('#startup-enter')!;
  const retry = root.querySelector<HTMLButtonElement>('#startup-retry')!;
  const music = root.querySelector<HTMLButtonElement>('#startup-music')!;
  const engine = createSound();
  const sound = { ...engine, ...trackInteractionCues(engine.cue) };
  const locale = resolveInitialLocale();
  const deviceSelection = readInitialDeviceVisuals();
  const copy = COPY[locale];
  const viewport = new AbortController();
  let entered = false, openingPending = false;
  let ready = false;
  let failed = false;
  let preparingTrack = false;
  let exit: Animation | undefined;
  let progressAnimation: Animation | undefined;
  let progressStage = -1;
  let progressSegment: ProgressSegment | undefined;
  let readyHold: Animation | undefined;
  const canAnimate = () => root.dataset.motion !== 'off' && !matchMedia('(prefers-reduced-motion: reduce)').matches;

  function advanceProgress(stage: 0 | 1 | 2 | 3) {
    if (stage <= progressStage) return progressAnimation;
    progressStage = stage;
    const { ceiling, duration, milestone, easing } = STARTUP_PROGRESS[stage];
    const motion = canAnimate();
    const handoff = progressSegment !== undefined;
    // The model, not getComputedStyle: a busy main thread samples a stale time while the old fill keeps moving on screen.
    const timelineTime = document.timeline?.currentTime;
    const now = typeof timelineTime === 'number' ? timelineTime : performance.now();
    const segment = progressSegment = advanceSegment(progressSegment, now, motion ? ceiling : milestone, motion ? duration : 0, easing);
    progressAnimation?.cancel();
    fill.style.transform = `scaleX(${segment.to})`;
    progressAnimation = motion && segment.duration > 0 ? fill.animate([{ transform: `scaleX(${segment.from})` }, { transform: fill.style.transform }],
      { id: 'startup-progress-fill', duration: segment.duration, fill: 'backwards', easing: easingCss(segment.easing) }) : undefined;
    // Pin a handoff to the moment it was sampled; left pending, it would start from that value on a later frame.
    if (progressAnimation && handoff) progressAnimation.startTime = segment.start;
    return progressAnimation;
  }

  // Every page load shows the screen: skipping it revealed the half-built lobby. Only test/perf tooling sets this key.
  try { entered = sessionStorage.getItem('skyline-rush-startup-skip') === '1'; } catch { /* Storage is optional. */ }
  document.documentElement.lang = locale;
  root.querySelector('#startup-tagline')!.textContent = copy.tagline;
  status.textContent = copy.steps[0];
  enter.firstElementChild!.textContent = copy.enter;
  retry.firstElementChild!.textContent = copy.retry;
  music.textContent = copy.music;
  app.inert = !entered;
  root.hidden = entered;

  const finishAudio = entered ? () => {} : startOpeningAudio(sound, music);
  if (!entered) {
    const { settings } = deviceSelection;
    root.dataset.motion = settings.enabled && !settings.comfortable ? settings.quality : 'off';
    advanceProgress(0);
    refreshFoldableViewport();
    window.addEventListener('resize', refreshFoldableViewport, { signal: viewport.signal });
    window.visualViewport?.addEventListener('resize', refreshFoldableViewport, { signal: viewport.signal });
  }

  retry.addEventListener('click', () => location.reload());

  function enterLobby(onEnter: () => void) {
    if (entered) return;
    finishAudio(true);
    entered = true;
    app.inert = false;
    viewport.abort();
    app.querySelector<HTMLElement>('#start-button')?.focus({ preventScroll: true });
    onEnter();
  }

  return {
    sound, deviceSelection,
    get entered() { return entered; },
    get openingPending() { return openingPending; },
    get waitingForFrame() { return !entered && !ready && !failed && !preparingTrack; },
    step(step: 1 | 2) {
      if (step === 1) viewport.abort(); // The game owns segment changes after it mounts.
      if (entered || failed || step <= progressStage) return;
      root.dataset.stage = String(step);
      status.textContent = copy.steps[step];
      advanceProgress(step);
    },
    async prepareTrack(prepare: (report: StartupTrackReport) => Promise<'ready' | 'unavailable'>): Promise<boolean> {
      if (entered) return true; // Explicit test/performance startup-skip flag only.
      preparingTrack = true;
      try {
        const result = await prepare((phase, percent) => {
          if (failed) return;
          root.dataset.trackPackState = phase;
          status.textContent = copy.trackSteps[phase] + (phase === 'downloading' || phase === 'updating' ? ` · ${percent}%` : '');
        });
        root.dataset.trackPackState = result;
        return !failed;
      } catch (error) {
        if (!failed) this.fail('track');
        console.error('Startup track assets failed:', error);
        return false;
      } finally { preparingTrack = false; }
    },
    queueFirstFrame(frame: FrameRequestCallback) {
      sound.primeStartupMusic();
      return requestAnimationFrame(frame);
    },
    async ready(onEnter: () => void, onOpeningSettled: () => void = () => {}) {
      if (!this.waitingForFrame) return;
      ready = true;
      const completion = advanceProgress(3);
      if (completion) await completion.finished.catch(() => {});
      if (failed) return;
      status.textContent = copy.complete;
      root.dataset.stage = 'complete';
      if (canAnimate()) {
        readyHold = progress.animate([{ opacity: 1 }, { opacity: 1, offset: .75 }, { opacity: .58 }],
          { id: 'startup-ready-hold', duration: 260, easing: 'ease-in-out', fill: 'forwards' });
        await readyHold.finished.catch(() => {});
      }
      if (failed) return;
      root.dataset.stage = '3';
      progress.hidden = true;
      // Optional and fetched while Enter waits: a failed cinematic chunk must never block Home.
      const opening = import('./cinematic-opening.ts').then(({ setupCinematicOpening }) => setupCinematicOpening(app, sound), () => null);
      enter.hidden = false;
      enter.focus({ preventScroll: true });
      enter.addEventListener('click', async () => {
        enter.disabled = true;
        const motion = root.dataset.motion;
        const animated = canAnimate();
        const cinematic = motion === 'high' || motion === 'medium';
        const arrival = animated ? prepareHomeArrival(app, motion === 'low') : [];
        if (animated && cinematic) root.dataset.entering = 'true';
        const film = animated ? await Promise.race([opening, new Promise<null>(done => setTimeout(done, 800, null))]) : null;
        // First visit: the film takes the scene under the opaque splash, which then dissolves onto its first shot.
        openingPending = true;
        let filmSettled = false;
        const settleOpening = () => {
          filmSettled = true;
          if (!root.hidden || !openingPending) return;
          openingPending = false;
          onOpeningSettled();
        };
        let filmStarted = false;
        if (!failed && film?.pending()) {
          enterLobby(onEnter);
          filmStarted = film.firstVisit(settleOpening);
          if (filmStarted) await new Promise(next => requestAnimationFrame(() => requestAnimationFrame(next)));
        }
        if (animated && !failed) {
          exit = root.animate([{ opacity: 1 }, { opacity: 1, offset: .22 }, { opacity: 0 }],
            { duration: filmStarted ? 640 : cinematic ? 360 : 240, easing: 'ease-in', fill: 'forwards' });
          await exit.finished.catch(() => {});
        }
        if (failed) { arrival.forEach(animation => animation.cancel()); return; }
        root.hidden = true;
        delete root.dataset.entering;
        enterLobby(onEnter);
        // The film plays Home's arrival when it ends; a skip shows Home at once.
        const playback = canAnimate() && !filmStarted ? 'play' : 'cancel';
        arrival.forEach(animation => animation[playback]());
        if (filmStarted) {
          if (filmSettled) settleOpening();
        } else if (animated && !film) {
          void opening.then(late => { if (!late?.firstVisit(settleOpening)) settleOpening(); });
        } else settleOpening();
      }, { once: true });
    },
    fail(reason: 'module' | 'renderer' | 'track') {
      failed = true;
      delete root.dataset.entering;
      root.dataset.stage = 'failed';
      finishAudio(false);
      progressAnimation?.cancel();
      readyHold?.cancel();
      exit?.cancel();
      entered = false;
      app.inert = true;
      root.hidden = false;
      progress.hidden = true;
      enter.hidden = true;
      error.textContent = copy[reason];
      error.hidden = false;
      retry.hidden = false;
      retry.focus({ preventScroll: true });
    },
  };
}

export const startup = setupStartup();
