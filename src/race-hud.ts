import { setTextIfChanged as setHudText, setHiddenIfChanged as setHudHidden, setAttributeIfChanged as setHudAttr, createAnimationGate, createAnimationBatch, setTransformIfChanged, createSpeedTickUpdater, createNitroSegmentUpdater } from './hud-dom.ts';
import { createFlightFxHud } from './flight-fx-hud.ts';
import { createCourseDistanceHud } from './race-course-progress.ts';
import { trackProgressBottom } from './hud-progress-offset.ts';
import { t, interpolate, getLocale, CATALOGS } from './i18n.ts';
import { icon } from './icons.ts';
import { raceClockState, raceClockTime } from './race-clock.ts';
import { racePosition, sprintGaps, gapChargeWarning, MAX_SPEED, driftTier } from './game.js';
import { ghostAt, type GhostRun } from './ghost.ts';
import { createCallouts } from './callouts.ts';
import { createRoadSafeFeedback } from './race-feedback-placement.ts';
import { createImpactHud } from './impact-hud.ts';
import type { ControlPreferences } from './control-settings.ts';
import type { VfxSettings } from './vfx-settings.ts';
import { createModePanels, type ModePanelOptions } from './race-hud-modes.ts';
import { createHaptics } from './haptics.ts';
import { createSprintReadyFeedback, type SprintReadyCue } from './sprint-ready-feedback.ts';
import { createSprintTierHud } from './sprint-tier-hud.ts';
import { orderRaceLeaderboard, graphRivalGap } from './course-hud-standings.ts';
import { PICKUP_HAPTIC_MS } from './pickup-feedback.ts';
import { createPickupFuelCue } from './pickup-fuel-cue.ts';

// The in-race HUD, written every HUD tick (~13 Hz) from the frame loop. It stays imperative:
// elements are looked up once, text/hidden are written only when they change, no Vue reactivity.
// The race and input come from the plain-JS simulation (game.js, input.ts); typing their snapshots is
// separate adapter work, so this boundary reads them untyped.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type HudRace = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type HudInput = any;
interface HudOptions extends ModePanelOptions {
  ui: Record<string, HTMLElement>;
  getRace(): HudRace;
  getControlPrefs(): ControlPreferences;
  /** Printed label of the first FLY key, e.g. SPACE. */
  flyKeyLabel(): string;
  getVisual(): VfxSettings;
  onSprintReady(cue: SprintReadyCue, delay?: number): void;
  timeTrialGhost(race: HudRace): GhostRun | null;
  isAutoThrottle(): boolean;
  /** GO stays on screen until this time after the countdown ends. */
  getGoUntil(): number;
  waitingForScenery(): boolean;
  setFly(on: boolean): void;
  updatePadHint(phase: string, elapsed: number): void;
  motionOptions(duration: string): { duration: number; easing: string };
  touchPreference: MediaQueryList;
  reducedMotion: MediaQueryList;
}
export interface HudMemory { previousFuel: number; previousNitro: number }
const HUD_NODE_IDS = ['ghost-split', 'style-score', 'aero-flow', 'aero-floor', 'aero-jet'];

export function createRaceHud(options: HudOptions) {
  const { ui, getRace, getControlPrefs, getVisual, motionOptions, touchPreference, reducedMotion } = options;
  const $ = <T extends Element = HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;
  const hudNodes = Object.fromEntries(HUD_NODE_IDS.map(id => [id, document.getElementById(id)!])) as Record<string, HTMLElement>;
  const modePanels = createModePanels(options);
  const updateCourseDistance = createCourseDistanceHud(ui.distance!, $('#race-length'), $('#race-route-map'));
  trackProgressBottom($('.race-progress'));
  const countdownNumber = $('#countdown-number');
  const countdownMotion = createAnimationGate(countdownNumber);
  const countdownLabel = $('#countdown-label');
  const raceClock = $('#race-clock');
  const raceClockStatus = $('#race-clock-state');
  const updateSpeedTicks = createSpeedTickUpdater([...document.querySelectorAll<HTMLElement>('.speed-ticks i')]);
  let leaderboardRows: HTMLElement[] = [];
  let roster = '';
  const racerRows = new Map<string, HTMLElement>();
  const positionFieldSize = document.getElementById('position-field-size');
  const touchButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-control]')];
  const speedNeedle = $<SVGElement>('#speed-needle');
  const positionChange = $('#position-change');
  const positionMotion = createAnimationBatch(), leaderboardMotion = createAnimationBatch();
  const boostStatus = document.createElement('span');
  boostStatus.id = 'boost-status';
  boostStatus.className = 'boost-status';
  $('.fuel-stat').append(boostStatus);
  const boostMotion = createAnimationGate(boostStatus);
  const fuelCue = createPickupFuelCue(ui['fuel-value']!.parentElement!, () => !getVisual().comfortable && !reducedMotion.matches);
  const callouts = createCallouts();
  const haptic = createHaptics();
  const eventCallout = $('#event-callout');
  const calloutMotion = createAnimationGate(eventCallout);
  const calloutReports = [$('#maneuver-report'), ui['skill-report']!, $('#action-report')];
  const nitroHud = document.createElement('div');
  nitroHud.className = 'nitro-hud';
  nitroHud.innerHTML = `<img data-wave3-hud-art="hud-nitro" src="${import.meta.env.BASE_URL}feature-assets/mobile-controls-hud/raster/hud-nitro@3x.webp" alt="" decoding="async"><span id="nitro-status">${t('hud.nitroCount', { n: 0 })}</span><div id="nitro-meter" class="nitro-meter" role="meter" aria-label="${t('hud.nitroAria')}" aria-valuemin="0" aria-valuemax="3" aria-valuenow="0">${Array.from({ length: 3 }, () => '<span class="nitro-segment"><i></i></span>').join('')}</div>`;
  $('.fuel-stat').append(nitroHud);
  nitroHud.querySelector('img')?.addEventListener('error', () => nitroHud.querySelector('img')?.remove(), { once: true });
  // Include the dynamically inserted NITRO status in the initial collision geometry.
  const feedbackPlacement = createRoadSafeFeedback(eventCallout, ui['driving-message']!, $<HTMLElement>('#impact-report'), $<HTMLElement>('.mode-indicator'));
  const updateImpact = createImpactHud(ui['impact-report']!, feedbackPlacement.refresh);
  const nitroSegments = [...nitroHud.querySelectorAll<HTMLElement>('.nitro-segment')].map(createNitroSegmentUpdater);
  const nitroStatus = $('#nitro-status');
  const nitroMeter = $('#nitro-meter');
  const nitroButton = touchButtons.find(button => button.dataset.control === 'nitro');
  const sprintReady = createSprintReadyFeedback(nitroButton, touchButtons.find(button => button.dataset.control === 'boost'), options.onSprintReady);
  const sprintTierHud = createSprintTierHud(document.body);
  const flightFx = createFlightFxHud($<HTMLElement>('.speed-streaks'), $<HTMLElement>('.flight-director'));
  // HUD text is read every tick: a plain catalog lookup (key parity is unit-tested), swapped on a language switch.
  let L: Record<string, string> = CATALOGS[getLocale() as keyof typeof CATALOGS];
  let flowKey = 'hud.streamlines', floorKey = 'hud.lowDrag', jetKey = 'hud.demo';
  function relabelAirflow(): void {
    setHudText(hudNodes['aero-flow']!, L[flowKey]!);
    setHudText(hudNodes['aero-floor']!, L[floorKey]!);
    setHudText(hudNodes['aero-jet']!, L[jetKey]!);
  }
  let leaderboardOrder = '';
  let previousPosition: number | null = null, positionUntil = 0, positionRace: HudRace | undefined, positionRivals = -1;
  let previousFlight: boolean | undefined; let previousFuel = 100, previousNitro = 0, nitroRefillUntil = 0;
  let previousBoost = false;
  let shownCallout: ReturnType<typeof callouts.update> = null;
  let lastDrivingMessage = '';
  let feedbackCar: unknown, lastImpact: unknown, lastDriftPayout: unknown, lastTrickPayout: unknown, lastPickup: unknown, lastNitroTime = 0;

  function updateSpeedAndPosition(now: number, race: HudRace, car: HudRace, calm: boolean): void {
    setHudText(ui.speed!, String(Math.round(car.speed * 3.6)));
    setTransformIfChanged(speedNeedle, `rotate(${-70 + Math.min(1, car.speed / (MAX_SPEED + 30)) * 140}deg)`);
    const position = racePosition(race);
    if (positionRace !== race || positionRivals !== race.rivals.length) { positionRace = race; positionRivals = race.rivals.length; previousPosition = null; positionUntil = 0; positionMotion.cancel(); }
    setHudText(ui.position!, race.rivals.length ? String(position).padStart(2, '0') : '—');
    if (previousPosition !== position) {
      if (race.rivals.length && previousPosition !== null && race.phase === 'racing') {
        const gained = position < previousPosition;
        positionChange.textContent = gained ? '↑' : '↓';
        positionChange.dataset.direction = ui.position!.dataset.direction = gained ? 'gained' : 'lost';
        positionChange.setAttribute('aria-label', L[gained ? 'hud.gained' : 'hud.lost']!);
        positionUntil = now + 1.2;
        positionMotion.cancel();
        if (!calm) {
          positionMotion.animate(ui.position!, [{ opacity: .4, transform: `rotateX(${gained ? '-' : ''}65deg)` }, { opacity: 1, transform: 'rotateX(0)' }], motionOptions('base'));
          positionMotion.animate(positionChange, [{ opacity: .35 }, { opacity: 1 }], motionOptions('slow'));
        }
      }
      previousPosition = position;
    }
    setHudHidden(positionChange, !race.rivals.length || race.phase !== 'racing' || now >= positionUntil);
    if (positionChange.hidden) delete ui.position!.dataset.direction;
    if (calm || race.phase !== 'racing') positionMotion.cancel();
  }
  function updateProgress(race: HudRace, car: HudRace): void {
    const clockState = raceClockState(race.phase);
    if (raceClock.dataset.state !== clockState) raceClock.dataset.state = clockState;
    setHudText(raceClockStatus, L[`race.clock.${clockState}`]!);
    setHudText(ui.timer!, raceClockTime(race.elapsed));
    updateCourseDistance(car.distance, race.length, !!race.endless);
    const timeGhost = race.mode === 'time' && getControlPrefs().ghost ? options.timeTrialGhost(race) : null;
    const split = hudNodes['ghost-split']!;
    setHudHidden(split, !timeGhost || race.phase !== 'racing');
    if (!split.hidden) {
      const delta = car.distance - ghostAt(timeGhost!, race.elapsed).distance;
      setHudText(split, t(delta >= 0 ? 'mode.ahead' : 'mode.behind', { n: Math.abs(Math.round(delta)) }));
      setHudAttr(split, 'data-ahead', String(delta >= 0));
    }
    setHudText(ui['fuel-value']!, String(Math.round(car.fuel)));
    setTransformIfChanged(ui['fuel-fill']!, `scaleX(${car.fuel / 100})`);
    setHudAttr(ui['fuel-meter']!, 'aria-valuenow', String(Math.round(car.fuel)));
    setHudAttr(ui['fuel-meter']!, 'aria-valuetext', `${car.fuel < 20 ? L['hud.lowCharge'] : ''}${Math.round(car.fuel)}%`);
    const pickup = fuelCue.update(race.phase === 'racing', race.elapsed, car.pickup);
    setHudAttr(ui['fuel-meter']!, 'data-refilling', pickup ? 'pickup' : String(race.phase === 'racing' && car.fuel > previousFuel && car.fuel < 100));
    previousFuel = car.fuel;
    setHudText(hudNodes['style-score']!, race.mode === 'gauntlet' ? t('mode.hazardHud', { n: race.hazards.filter((h: HudRace) => h.passed).length, total: race.hazards.length, score: Math.floor(car.score) }) : interpolate(L['hud.style']!, { n: Math.floor(car.score) }));
    setHudText(ui.altitude!, Math.max(0, car.altitude).toFixed(1));
  }
  function updateNitro(now: number, race: HudRace, car: HudRace, state: ReturnType<typeof sprintReady.update>, tierCaption: string, calm: boolean): void {
    if (nitroMeter.dataset.nitroState !== state) nitroMeter.dataset.nitroState = state;
    if (nitroButton) {
      const label = t(state === 'ready' ? 'hud.nitroReady' : state === 'active' ? 'hud.nitroActive'
        : state === 'charging' ? 'hud.nitroCharging' : 'hud.nitroUnavailable');
      if (nitroButton.getAttribute('aria-label') !== label) nitroButton.setAttribute('aria-label', label);
    }
    // Only on change: a same-value rewrite every frame still fires attribute observers (tests/handoff-browser.spec.js).
    const charge = String(Math.round(car.nitro * 100) / 100);
    if (nitroMeter.getAttribute('aria-valuenow') !== charge) nitroMeter.setAttribute('aria-valuenow', charge);
    nitroMeter.classList.toggle('is-max', car.nitro >= 3);
    nitroMeter.classList.toggle('is-low', car.nitro > 0 && car.nitro < .6);
    if (car.nitro > previousNitro && race.phase === 'racing') nitroRefillUntil = now + .6;
    setHudAttr(nitroMeter, 'data-refilling', String(race.phase === 'racing' && now < nitroRefillUntil));
    setHudText(nitroStatus, state === 'ready' ? L['hud.nitroReady']! : state === 'disabled' ? L['hud.nitroUnavailable']!
      : state === 'active' ? tierCaption : interpolate(L['hud.nitroCount']!, { n: car.nitro.toFixed(2) }));
    for (const [index, updateSegment] of nitroSegments.entries()) {
      const fill = Math.min(1, Math.max(0, car.nitro - index));
      updateSegment(fill, fill === 1 && previousNitro < index + 1, race.phase === 'racing' && !calm);
    }
    previousNitro = car.nitro;
  }
  function updateCallout(race: HudRace, impactAge: number, calm: boolean): void {
    const callout = callouts.update(race, impactAge <= 1.1);
    if (!callout || calm) calloutMotion.cancel();
    setHudHidden(eventCallout, !callout);
    if (callout === shownCallout) return;
    for (const report of calloutReports) report.hidden = true;
    if (callout) {
      const report = calloutReports[callout.kind === 'perfect' ? 0 : callout.kind === 'near' ? 1 : 2]!;
      const detail = document.createElement('span');
      detail.textContent = callout.detail;
      report.replaceChildren(document.createTextNode(callout.title), detail);
      report.hidden = false;
      eventCallout.dataset.kind = callout.kind;
      eventCallout.setAttribute('aria-label', `${callout.title} · ${callout.detail}`);
      calloutMotion.cancel();
      if (!calm) calloutMotion.animate([
        { opacity: 0 }, { opacity: 1 },
      ], { duration: 120, easing: 'ease-out' });
    }
    shownCallout = callout;
    feedbackPlacement.refresh();
  }
  function updateBoostAndFeedback(now: number, race: HudRace, car: HudRace, nitroActive: boolean, flying: boolean, calm: boolean): void {
    const visual = getVisual(), tokyoCharge = race.trackId === 'tokyo' && car.section === 'boost-tunnel' && car.altitude < .1 && car.speed >= 20;
    document.body.classList.toggle('low-charge', car.fuel < 20); document.body.classList.toggle('tokyo-charge-zone', tokyoCharge && race.phase === 'racing');
    document.body.classList.toggle('boosting', (car.boosting || nitroActive || (car.miniBoost > 0 && car.boostTunnelEvent)) && race.phase === 'racing');
    document.body.classList.toggle('boost-draining', car.boosting && race.phase === 'racing'); // BOOST alone, not NITRO or tunnel mini-boost: tints the charge bar
    const tunnelBoost = race.phase === 'racing' && car.miniBoost > 0 && car.boostTunnelEvent &&
      race.elapsed - car.boostTunnelEvent.time < 3.6;
    const boost = (car.boosting || nitroActive || tunnelBoost) && race.phase === 'racing';
    const charging = car.fuel < 100 && !flying;
    setHudText(boostStatus, L[tunnelBoost ? 'hud.hyperdrive' : boost ? 'hud.thrustActive' : car.fuel === 0 ? 'hud.chargeEmpty' : charging ? 'hud.recharging' : 'hud.boostReady']!);
    setHudAttr(boostStatus, 'data-state', boost ? 'active' : car.fuel === 0 ? 'empty' : charging ? 'charging' : 'ready');
    if (calm || race.phase !== 'racing') boostMotion.cancel();
    else if (boost && !previousBoost) {
      boostMotion.animate([{ opacity: 0.4, transform: 'translateX(-5px)' }, { opacity: 1, transform: 'translateX(0)' }], { duration: 180 });
    }
    if (feedbackCar === car && race.phase === 'racing' && touchPreference.matches && visual.haptics && !calm) {
      const hit = car.impact && car.impact !== lastImpact;
      const burst = car.nitroTime > lastNitroTime || (boost && !previousBoost);
      const driftPaid = car.driftPayout && car.driftPayout !== lastDriftPayout;
      const trickPaid = car.trickPayout?.nitro > 0 && car.trickPayout !== lastTrickPayout;
      const pickupPulse = car.pickup && car.pickup !== lastPickup ? PICKUP_HAPTIC_MS[car.pickup.tier] ?? 0 : 0;
      if (hit || burst || driftPaid || trickPaid) {
        haptic(hit ? [18, 30, 18] : trickPaid ? [12, 20, 12] : burst ? 25 : 15);
      } else if (pickupPulse) haptic(pickupPulse);
    }
    feedbackCar = car; lastImpact = car.impact; lastNitroTime = car.nitroTime; lastPickup = car.pickup;
    lastDriftPayout = car.driftPayout;
    lastTrickPayout = car.trickPayout;
    previousBoost = boost;
    flowKey = boost ? 'hud.highVelocity' : 'hud.streamlines';
    floorKey = flying ? 'hud.downwash' : visual.aeroMode === 'downforce' ? 'hud.suction' : 'hud.lowDrag';
    jetKey = boost ? 'hud.thrustActive' : race.phase === 'ready' ? 'hud.demo' : 'hud.standby';
    relabelAirflow();
    flightFx(now, -car.steering * 5, visual.enabled && !calm && race.phase === 'racing' ? String(boost ? visual.speedLines : 0) : '0');
  }
  function updateTouchButtons(race: HudRace, input: HudInput, tap: boolean): void {
    touchButtons.forEach(button => {
      const control = button.dataset.control!;
      const active = control === 'left' ? input.steer < 0 : control === 'right' ? input.steer > 0 : !!input[control];
      button.classList.toggle('is-held', active);
      setHudAttr(button, 'aria-pressed', String(active));
      // Daily no-flight and toggle mode vary the label; written only when it changes (applyI18n resets it to 'hint.fly').
      if (control === 'fly') {
        const label = L[race.modifier === 'no-flight' ? 'daily.flightDisabled.aria' : tap ? active ? 'hud.tapToLand' : 'hud.tapToFly' : 'hint.fly']!;
        if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
      }
    });
  }
  function updateCountdown(now: number, race: HudRace, calm: boolean): void {
    const countdown = race.phase === 'countdown';
    const loading = countdown && options.waitingForScenery();
    setHudHidden(ui.countdown!, !(countdown || (race.phase === 'racing' && now < options.getGoUntil())));
    if (loading || ui.countdown!.hidden || calm) countdownMotion.cancel();
    const step = loading ? 'loading' : countdown ? String(Math.ceil(race.countdown)) : 'GO';
    if (ui.countdown!.dataset.step !== step) {
      ui.countdown!.dataset.step = step;
      if (!loading && !calm && !ui.countdown!.hidden) countdownMotion.animate([{ opacity: 0.4, transform: `scale(${countdown ? 1.3 : 0.65})` }, { opacity: 1, transform: 'scale(1)' }], motionOptions(countdown ? 'base' : 'slow'));
    }
    setHudText(countdownNumber, loading ? '' : countdown ? step : L['hud.go']!);
    setHudText(countdownLabel, L[loading ? 'hud.loadingScenery' : countdown ? options.isAutoThrottle() ? 'hud.autoReady' : 'hud.holdReady' : 'hud.goSkyline']!);
  }
  function updateStatus(race: HudRace, car: HudRace, input: HudInput, impactAge: number): void {
    const length = race.length;
    let status = L[`phase.${race.phase}`]!;
    if (race.endless && race.mode === 'endless') status = t('mode.endlessHud', { lives: Math.max(0, 5 - car.collisions), next: Math.floor(car.distance / 1000) + 1 });
    else if (race.phase === 'racing' && race.mode === 'classic' && car.distance >= length - 500) {
      const { ahead, behind } = sprintGaps(race);
      status = `${L['hud.final']}${ahead !== null ? ` · +${Math.round(ahead)} m` : ''}${behind !== null ? ` · −${Math.round(behind)} m` : ''}`;
    }
    setHudText(ui['race-status']!, status);
    const gapWarning = race.phase === 'racing' ? gapChargeWarning(race) : null;
    const message = race.phase !== 'racing' || impactAge < 1.1 ? '' : input.fly && car.speed < 18 ? L['hud.reachLiftOff']! : car.exhausted && input.fly ? L['hud.releaseRecharge']!
      : gapWarning ? interpolate(L['hud.gapCharge']!, { n: Math.ceil(gapWarning.need) }) : car.driftHold?.reward ? L['hud.driftRelease']! : '';
    setHudText(ui['driving-message']!, message);
    if (gapWarning) setHudAttr(ui['driving-message']!, 'data-tone', 'warning'); else delete ui['driving-message']!.dataset.tone;
    if (message !== lastDrivingMessage) { lastDrivingMessage = message; feedbackPlacement.refresh(); }
  }
  function updateLeaderboard(race: HudRace, car: HudRace, calm: boolean): void {
    const names = ['YOU', ...race.rivals.map((rival: { name: string }) => rival.name)];
    if (names.join(',') !== roster) {
      roster = names.join(',');
      if (positionFieldSize) setHudText(positionFieldSize, names.length === 1 ? '' : `/ ${String(names.length).padStart(2, '0')}`);
      leaderboardMotion.cancel();
      ui.leaderboard!.innerHTML = names.map(() => '<div class="racer"><span></span><i></i><strong></strong><span></span></div>').join('');
      leaderboardRows = [...ui.leaderboard!.children] as HTMLElement[];
      racerRows.clear();
      names.forEach((name, i) => {
        if (name !== 'YOU') leaderboardRows[i]!.children[2]!.setAttribute('lang', 'en');
        racerRows.set(name, leaderboardRows[i]!);
      });
      leaderboardOrder = '';
    }
    const racers: { name: string; distance: number; player?: boolean }[] = orderRaceLeaderboard([{ name: 'YOU', distance: car.distance, player: true }, ...race.rivals], race.course?.standings);
    const order = racers.map(racer => racer.name).join(',');
    if (calm || race.phase !== 'racing') leaderboardMotion.cancel();
    if (order !== leaderboardOrder) {
      // FLIP reads geometry only on a rank change, with all reads batched before writes.
      const before = !calm && race.phase === 'racing' && leaderboardOrder ? new Map(leaderboardRows.map(row => [row, row.getClientRects().length ? row.getBoundingClientRect().top : NaN])) : null;
      leaderboardMotion.cancel();
      ui.leaderboard!.replaceChildren(...racers.map(racer => racerRows.get(racer.name)!));
      // Phones show only the car ahead, YOU and the car behind (CSS hides the rest); first or last place shifts the window.
      const you = racers.findIndex(racer => racer.player);
      const first = Math.max(0, Math.min(you - 1, racers.length - 3));
      racers.forEach((racer, i) => racerRows.get(racer.name)!.toggleAttribute('data-near', i >= first && i < first + 3));
      // A row hidden before (NaN start) just appears: `if (delta)` skips it.
      const moves = before ? leaderboardRows.map(row => [row, before.get(row)! - row.getBoundingClientRect().top] as const) : [];
      for (const [row, delta] of moves) if (delta) leaderboardMotion.animate(row, [{ transform: `translateY(${delta}px)` }, { transform: 'translateY(0)' }], motionOptions('base'));
      leaderboardOrder = order;
    }
    racers.forEach((racer, i) => {
      const row = racerRows.get(racer.name)!;
      row.classList.toggle('is-player', !!racer.player);
      setHudText(row.children[0]!, String(i + 1));
      setHudText(row.children[2]!, racer.player ? L['hud.you']! : racer.name); // 'YOU' stays the row key
      const graphGap = race.course?.standings && graphRivalGap(race.course.standings, racer.name);
      const gap = graphGap ?? racer.distance - car.distance;
      setHudText(row.children[3]!, racer.player ? L['hud.you']! : `${gap >= 0 ? '+' : '−'}${Math.abs(gap).toFixed(0)} m`);
    });
  }

  function update(now: number, input: HudInput): void {
    const race = getRace();
    const visual = getVisual();
    modePanels.update(race);
    const car = race.player;
    const impactAge = car.impact ? race.elapsed - car.impact.time : 10;
    const calm = !visual.enabled || visual.comfortable || reducedMotion.matches;
    const flying = car.altitude > 0.25;
    updateSpeedAndPosition(now, race, car, calm);
    updateProgress(race, car);
    const prefs = getControlPrefs();
    const tap = touchPreference.matches && prefs.flyMode === 'toggle';
    // A toggle latch would keep the empty thruster held and block recharge (game.js only clears exhausted when fly is off).
    if (prefs.flyMode === 'toggle' && input.fly && (car.exhausted || car.fuel <= 0)) options.setFly(false);
    const flyKey = touchPreference.matches ? '' : options.flyKeyLabel().toUpperCase();
    const hold = touchPreference.matches ? L[tap ? 'hud.tapFly' : 'hud.holdFly']! : interpolate(L['hud.holdKey']!, { key: flyKey });
    const release = touchPreference.matches ? L['hud.releaseFly']! : interpolate(L['hud.releaseKey']!, { key: flyKey });
    const touchdown = car.landing && race.elapsed - car.landing.time < 1.1;
    const depleted = car.exhausted || car.fuel <= 0;
    const state = L[car.thrusting ? car.verticalSpeed > 0.2 ? 'hud.ascending' : 'hud.cruise' : car.altitude > 0.25 ? 'hud.descending' : touchdown ? 'hud.touchdown' : depleted ? 'hud.recharging' : car.speed >= 18 ? 'hud.readyToFly' : 'hud.buildSpeed']!;
    const nitroActive = car.nitroTime > 0 && race.phase === 'racing';
    const airDash = car.thrusting && car.boosting;
    // One caption per sprint tier and chain step, shared by every HUD line that names it (sprint-tier-hud.ts).
    const tierCaption = sprintTierHud.update(race.phase === 'racing', nitroActive, car.boosting, car.nitroBurst, L);
    setHudText(ui['flight-state']!, race.modifier === 'no-flight' ? L['daily.flightDisabled.state']! : nitroActive && car.nitroBurst > 1 ? tierCaption! : car.thrusting && car.nitroTime > 0 ? L['hud.airDashNitro']! : airDash ? L['hud.airDash']! : nitroActive ? tierCaption! : car.trick && !car.trick.done ? L['hud.trick']! : car.inShortcut ? L['callout.shortcut']!
      : car.drift ? interpolate(L['callout.drift']!, { tier: L[driftTier(car.drift.time) ? `callout.drift.tier.${driftTier(car.drift.time)}` : 'hud.driftBuilding']! }) : car.miniBoost > 0 && !touchdown ? L['hud.miniBoost']! : state);
    updateNitro(now, race, car, sprintReady.update(race.phase, car, nitroActive, !!input.boost, visual.enabled && !calm), tierCaption ?? '', calm);
    updateCallout(race, impactAge, calm);
    document.body.classList.toggle('nitro-active', nitroActive);
    // Inside a shortcut only BOOST drains (3/s); plain flight there is free.
    setHudText(ui['flight-budget']!, race.modifier === 'no-flight' ? '—' : car.inShortcut && !airDash ? '∞' : `${(car.fuel / (car.inShortcut ? 3 : airDash ? 22 : 19)).toFixed(1)}s`);
    setHudText(ui['flight-instruction']!, race.modifier === 'no-flight' ? L['daily.flightDisabled.reason']! : car.thrusting ? interpolate(L['hud.steerAir']!, { action: L[tap ? 'hud.tapLand' : 'hud.releaseDescend']! }) : car.altitude > 0.25 ? depleted ? L['hud.autoLand']! : interpolate(L['hud.climbAgain']!, { hold })
      : car.exhausted ? interpolate(L['hud.rechargeRoad']!, { action: tap ? L['hud.tapLand']! : release }) : car.speed < 18 ? interpolate(L['hud.reachLift']!, { hold }) : depleted ? L['hud.charging']! : interpolate(L[tap ? 'hud.lift' : 'hud.liftLand']!, { hold }));
    setHudText(ui['fuel-caption']!, race.modifier === 'no-flight' ? L['daily.flightDisabled.fuel']! : car.exhausted ? interpolate(L['hud.toRecharge']!, { action: tap ? L['hud.land']! : release }) : L[race.trackId === 'tokyo' && car.section === 'boost-tunnel' && car.altitude < .1 && car.speed >= 20 ? 'hud.tokyoChargeZone' : car.boosting ? 'hud.sharedCharge' : car.thrusting ? 'hud.thrustersOn' : flying ? !input.fly && car.fuel < 100 ? 'hud.glideRecharge' : 'hud.descendRoad' : 'hud.groundRecharge']!);
    setHudText(ui['climb-rate']!, `${car.verticalSpeed >= 0 ? '+' : ''}${car.verticalSpeed.toFixed(1)} M/S`);
    setTransformIfChanged(ui['height-indicator']!, `translateY(${-Math.max(0, car.altitude) / 12 * 110}px)`);
    updateBoostAndFeedback(now, race, car, nitroActive, flying, calm);
    updateImpact(car, race.elapsed, race.phase === 'racing');
    updateTouchButtons(race, input, tap);
    options.updatePadHint(race.phase, race.elapsed);
    setHudText(ui['speed-caption']!, tierCaption ?? L[race.phase === 'ready' ? 'hud.readyTakeoff' : options.isAutoThrottle() ? 'hud.autoOverride' : 'hud.tagline']!);
    document.body.classList.toggle('airborne', flying);
    document.body.classList.toggle('collision', impactAge < 0.45 && race.phase === 'racing');
    if (previousFlight !== flying) {
      setHudText(ui['flight-mode']!, L[flying ? 'hud.flightMode' : 'hud.roadMode']!);
      ui['mode-icon']!.innerHTML = icon(flying ? 'fly' : 'road');
      previousFlight = flying;
    }
    updateCountdown(now, race, calm);
    updateStatus(race, car, input, impactAge);
    updateLeaderboard(race, car, calm);
    updateSpeedTicks(car.speed);
  }

  return {
    update,
    /** A new race starts: charge and NITRO refill cues compare against a full tank and empty NITRO. */
    resetMemory(): void { previousFuel = 100; previousNitro = 0; sprintReady.reset(); },
    memory: (): HudMemory => ({ previousFuel, previousNitro }),
    restoreMemory(memory: HudMemory): void { ({ previousFuel, previousNitro } = memory); },
    /** The flight/road label is change-gated; the next tick rewrites it. */
    forgetFlightMode(): void { previousFlight = undefined; },
    /** Language switch: keep static labels and cached live values in the same locale. */
    relabel(): void {
      L = CATALOGS[getLocale() as keyof typeof CATALOGS];
      relabelAirflow();
      nitroMeter.setAttribute('aria-label', t('hud.nitroAria'));
      if (positionChange.dataset.direction) positionChange.setAttribute('aria-label', t(positionChange.dataset.direction === 'gained' ? 'hud.gained' : 'hud.lost'));
      previousFlight = undefined; // the next HUD tick rewrites the change-gated labels
    },
  };
}
