import { loadCircuitLapBest } from './circuit-records.ts';
import { t, trackName, getLocale, applyI18n } from './i18n.ts';
import { icon } from './icons.ts';
import { timeString } from './time-format.ts';
import { setTextIfChanged } from './hud-dom.ts';
import { presentationPlacementBadge, placementBadgeArtwork } from './finish-placement-badge.ts';
import { careerMedalIcon, collectibleIconUrl } from './collectible-icons.ts';
import { stuntMedal, stuntHeatContinues } from './stunt-attack.ts';
import { sprintTotal, type SprintSeries } from './sprint-series.ts';
import { cupStandings, cupComplete, cupTotalTime, type CupState } from './championship-cup.ts';
import type { Settlement } from './race-results.ts';
import type { ChallengeMedalId } from './history-challenge-medals.ts';
import type { StuntRun } from './stunt-attack.ts';
import { createVictoryConfetti, type VictoryConfettiOptions } from './victory-confetti.ts';
import { crossedFinishLine } from './race-finish.js';
import { finishCrowdCheers } from './finish-crowd-audio.ts';

// The simulation race comes from plain-JS game.js; only its finished result fields are read here.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type FinishedRace = any;
export interface FinishedResult {
  best: number; record: boolean; medals: string[];
  challengeMedals?: readonly ChallengeMedalId[];
  unlockedCar?: true;
  series: SprintSeries | null; cup: CupState | null; stunt: StuntRun | null;
  /** Track the NEXT button offers, if any. */
  next: string | null;
}
type CountFormat = 'time' | 'style';
export interface ResultView {
  title: string;
  outcome?: 'victory' | 'failed' | 'complete';
  copy: string;
  medalIcon?: string;
  /** Result stat rows (static markup built from translated strings and numbers). */
  stats: string;
  standings?: ReturnType<typeof cupStandings>;
  nextStage?: string;
  nextTrack?: string;
  unlockedCar?: true;
  style?: { aria: string; html: string };
  /** Values that count up on reveal, in stat order: time, best, style score. */
  counts: { value: number; format: CountFormat }[];
}
const row = (label: string, value: string | number): string => `<div><span>${label}</span><strong>${value}</strong></div>`;

function eliminationView(race: FinishedRace): ResultView {
  const { result } = race;
  return {
    title: t(result.success ? 'mode.eliminationWon' : 'mode.eliminationLost'),
    copy: t('mode.eliminationSummary', { n: race.elimination.eliminated.length }),
    stats: `<div><span>${t('mode.eliminationPosition')}</span><strong>${result.position} / ${race.grid?.length ?? race.rivals.length + 1}</strong></div>
      <div><span>${t('mode.totalTime')}</span><strong>${timeString(result.time)}</strong></div>`,
    counts: [],
  };
}
function stuntView(race: FinishedRace, { best, stunt }: FinishedResult): ResultView {
  const run = stunt!;
  const continuing = stuntHeatContinues(run, race.result.endReason);
  const left = Math.max(0, run.duration - run.elapsed);
  const medal = continuing ? null : stuntMedal(run.score, run.duration);
  return {
    title: t(continuing ? 'mode.stuntHeatEnd' : 'mode.stuntComplete'),
    copy: t('mode.stuntSummary', { heats: run.heats, max: run.maxCombo, air: run.airTime.toFixed(1) }),
    ...(continuing ? { nextStage: t('mode.stuntNext', { sec: Math.ceil(left) }) } : {}),
    stats: row(t('mode.stuntPoints'), Math.round(run.score)) + row(t('mode.stuntTime'), `${Math.floor(run.elapsed)} / ${run.duration} s`) +
      (continuing ? '' : row(t('mode.stuntBest'), Math.round(best)) + row(t('mode.stuntMedal'), medal ? t('mode.medal.' + medal) : t('mode.medal.none'))),
    counts: [],
  };
}
function cupView(_race: FinishedRace, { cup }: FinishedResult): ResultView {
  const finishedCup = cup!;
  const standings = cupStandings(finishedCup);
  const complete = cupComplete(finishedCup);
  const you = standings.find(entry => entry.name === 'YOU')!;
  return {
    title: t(complete ? standings[0]!.name === 'YOU' ? 'mode.cupWon' : 'mode.cupComplete' : 'mode.cupStage', {
      n: finishedCup.results.length, total: finishedCup.tracks.length,
    }),
    copy: '',
    standings,
    nextStage: complete ? '' : t('mode.cupNext', { track: trackName(finishedCup.tracks[finishedCup.results.length]!, getLocale()) }),
    stats: row(t('race.position'), `${standings.indexOf(you) + 1} / ${standings.length}`)
      + row(t('mode.totalTime'), timeString(cupTotalTime(finishedCup))) + row(t('mode.cupPts'), you.points),
    counts: [],
  };
}
function stageView(race: FinishedRace, { series }: FinishedResult): ResultView {
  const sprint = series!;
  const index = sprint.results.length;
  return {
    title: t('mode.stageComplete', { n: index, total: sprint.count }),
    copy: t('mode.stageContinue'),
    nextStage: t('mode.nextStage', { n: index + 1, total: sprint.count }),
    stats: row(t('mode.stageTime'), timeString(race.elapsed)) + row(t('mode.totalTime'), timeString(sprintTotal(sprint))),
    counts: [],
  };
}
function cleanFailedView(race: FinishedRace): ResultView {
  return {
    title: t('mode.cleanFailed'),
    copy: t('mode.cleanFailedCopy', { n: race.result.collisions }),
    stats: row(t('mode.collision'), race.result.collisions) + row(t('result.yourTime'), timeString(race.elapsed)),
    counts: [],
  };
}
function checkpointFailedView(race: FinishedRace): ResultView {
  const { passed, gates, perfect } = race.checkpoint;
  return {
    title: t('mode.checkpointFailed'),
    copy: t('mode.checkpointFailedCopy', { n: passed, total: gates.length }),
    stats: row(t('mode.gates'), `${passed} / ${gates.length} · ${t('mode.perfect')}: ${perfect}`) + row(t('mode.totalTime'), timeString(race.elapsed)),
    counts: [],
  };
}
function standardView(race: FinishedRace, { best, record, medals, series, next }: FinishedResult): ResultView {
  const { result } = race;
  const displayedTime = series ? sprintTotal(series) : race.elapsed;
  const finishBadge = race.mode === 'classic' && !series && result.success === true
    ? presentationPlacementBadge(result.position, race.rivals.length + 1, getLocale()) : null;
  const rank = race.rivals.length ? `${result.position}<small> / ${race.rivals.length + 1}</small>` : t('mode.solo');
  return {
    title: series ? t('mode.seriesComplete') : race.mode !== 'classic' ? t('mode.resultTitle') : t(result.position === 1 ? 'overlay.winTitle' : 'overlay.finishTitle'),
    copy: t(record ? 'overlay.recordCopy' : 'overlay.againCopy') + t('overlay.summary', { near: result.nearMisses, contacts: result.collisions })
      + (race.mode === 'gauntlet' ? ' ' + t('mode.hazardResult', { n: race.hazards.filter((h: { passed: boolean }) => h.passed).length, total: race.hazards.length }) : '')
      + (medals.length ? t('overlay.medal', { list: medals.map(id => t(`medal.${id}`)).join(t('list.separator')) }) : ''),
    medalIcon: medals.map(careerMedalIcon).find(Boolean),
    ...(next ? { nextTrack: trackName(next, getLocale()) } : {}),
    stats: `<div><span>${t('race.position')}</span><strong>${rank}</strong></div>`
      + row(t('result.yourTime'), timeString(displayedTime)) + row(t('result.best'), timeString(best))
      + (finishBadge ? `<div class="result-placement">
        <img class="result-trophy-art" src="${placementBadgeArtwork(finishBadge.tier, import.meta.env?.BASE_URL ?? '/').src}" width="96" height="96" alt="" aria-hidden="true">
        ${row(getLocale() === 'zh-TW' ? '完賽名次徽章（僅展示）' : 'Placement badge (display only)', finishBadge.name)}
      </div>` : '')
      + (finishBadge && result.position === 1 ? `<span class="desktop-result-winning-emblem" aria-hidden="true"><strong>${rank}</strong></span>` : ''),
    style: {
      aria: t('result.starsAria', { n: result.stars }),
      html: `<div class="style-stars" aria-hidden="true">${Array.from({ length: 3 }, (_, i) => `<span class="${i < result.stars ? 'earned' : ''}">${icon('star')}</span>`).join('')}</div><strong>${t('result.style', { score: result.score })}</strong><small>${t('result.styleHelp')}<br>${t('result.styleStars', { two: race.length * 0.25, three: race.length * 0.5 })}</small>`,
    },
    counts: [{ value: displayedTime, format: 'time' }, { value: best, format: 'time' }, { value: result.score, format: 'style' }],
  };
}

function endlessView(race: FinishedRace, { best, record }: FinishedResult): ResultView {
  return { title: t('mode.endlessFinished'), copy: t(record ? 'mode.endlessRecord' : 'mode.endlessSummary'),
    stats: row(t('mode.endlessDistance'), (race.result.distance / 1000).toFixed(2) + ' km') +
      row(t('mode.endlessBest'), (best / 1000).toFixed(2) + ' km') + row(t('mode.totalTime'), timeString(race.elapsed)), counts: [] };
}

function circuitView(race: FinishedRace, { best }: FinishedResult): ResultView {
  const times = race.circuit.player.lapTimes;
  return { title: t('circuit.complete'), copy: t('circuit.summary', { laps: race.config.laps }),
    stats: row(t('result.yourTime'), timeString(race.result.time)) + row(t('result.best'), timeString(best)) +
      row(t('circuit.best'), timeString(Math.min(loadCircuitLapBest(race.config) ?? Infinity, ...times.map((lap: { time: number }) => lap.time)))) +
      times.map((lap: { time: number }, i: number) => row(t('circuit.lapRow', { lap: i + 1 }), timeString(lap.time))).join(''), counts: [] };
}

// First match wins: mode-specific outcomes before the generic podium screen.
const VIEWS: [(race: FinishedRace, finished: FinishedResult) => unknown, (race: FinishedRace, finished: FinishedResult) => ResultView][] = [
  [race => race.mode === 'endless', endlessView],
  [race => race.mode === 'circuit', circuitView],
  [race => race.mode === 'elimination', eliminationView],
  [(_race, { stunt }) => stunt, stuntView],
  [(_race, { cup }) => cup, cupView],
  [(_race, { series }) => series && series.results.length < series.count, stageView],
  [race => race.mode === 'time' && !race.result.success, cleanFailedView],
  [race => race.mode === 'checkpoint' && !race.result.success, checkpointFailedView],
];
export function resultView(race: FinishedRace, finished: FinishedResult): ResultView {
  const view = (VIEWS.find(([applies]) => applies(race, finished))?.[1] ?? standardView)(race, finished);
  view.outcome = race.result.success === false ? 'failed' : race.mode === 'classic' && race.rivals.length > 0 && race.result.position === 1 && race.result.success === true && !finished.series ? 'victory' : 'complete';
  if (finished.unlockedCar) view.unlockedCar = true;
  if (finished.challengeMedals?.length) view.copy += t('challengeMedal.new', {
    list: finished.challengeMedals.map(id => t(`challengeMedal.${id}`)).join(t('list.separator')),
  });
  return view;
}

export interface ResultCount { element: HTMLElement; value: number; format(value: number): string }
export function animateResultCounts(counts: readonly ResultCount[], count: number): boolean {
  counts.forEach(({ element, value, format }, i) => {
    const progress = Math.max(0, Math.min(1, count * 3 - i));
    setTextIfChanged(element, format(value * (1 - (1 - progress) ** 3)));
  });
  return counts.length === 0 || count >= 1;
}
const FORMATS: Record<CountFormat, (value: number) => string> = {
  time: timeString,
  style: value => t('result.style', { score: Math.round(value) }),
};

/** Writes a result view into the race overlay; returns the elements whose numbers count up on reveal. */
export function setupResultScreen(afterRender: () => void = () => {}, openGarage: () => void = () => {}) {
  const $ = <T extends Element = HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;
  const title = $('#overlay-title'), copy = $('#overlay-copy'), stats = $('#result-stats');
  const nextStage = $('#next-stage'), nextTrack = $('#next-track'), style = $('#result-style');
  const standings = $('#result-standings');
  const garage = $('#result-car-garage');
  garage.addEventListener('click', openGarage);
  return function render(view: ResultView): ResultCount[] {
    garage.hidden = !view.unlockedCar;
    title.textContent = view.title;
    title.dataset.outcome = view.outcome ?? 'complete';
    copy.textContent = view.copy;
    copy.hidden = !view.copy;
    if (view.medalIcon) {
      const badge = document.createElement('img');
      badge.className = 'result-career-medal';
      badge.src = collectibleIconUrl(view.medalIcon);
      badge.alt = '';
      badge.width = badge.height = 28;
      badge.onerror = () => badge.remove();
      copy.append(badge);
    }
    standings.hidden = !view.standings;
    standings.replaceChildren(...(view.standings ?? []).map(({ name, points }, index) => {
      const entry = document.createElement('li');
      const label = document.createElement('span');
      const score = document.createElement('strong');
      const player = name === 'YOU';
      label.textContent = `${index + 1}. ${player ? t('hud.you') : name}`;
      score.textContent = `${points} ${t('mode.cupPts')}`;
      if (player) entry.setAttribute('aria-current', 'true');
      entry.append(label, score);
      return entry;
    }));
    if (view.nextStage !== undefined) nextStage.textContent = view.nextStage;
    if (view.nextTrack !== undefined) nextTrack.textContent = view.nextTrack;
    stats.innerHTML = view.stats;
    // Decorative art failure never hides the real placement name.
    for (const image of stats.querySelectorAll<HTMLImageElement>('.result-trophy-art')) {
      image.onerror = () => { image.hidden = true; };
    }
    style.hidden = !view.style;
    if (view.style) { style.setAttribute('aria-label', view.style.aria); style.innerHTML = view.style.html; }
    afterRender();
    if (!view.counts.length) return [];
    const targets = [stats.children[1]!.querySelector('strong')!, stats.children[2]!.querySelector('strong')!, $('#result-style > strong')];
    return view.counts.map(({ value, format }, i) => ({ element: targets[i] as HTMLElement, value, format: FORMATS[format] }));
  };
}

/** Highlights and focuses the same action the result's visible controls offer. */
export function setupOverlayActions({ calm, quality }: Omit<VictoryConfettiOptions, 'active'> = { calm: () => true, quality: () => 'low' }) {
  const button = (id: string) => document.getElementById(id) as HTMLButtonElement;
  const resume = button('resume-button'), again = button('again-button'), leave = button('pause-leave');
  const photo = button('photo-open');
  const pauseTool = button('pause-button'), pauseClose = button('pause-overlay-close');
  pauseClose.addEventListener('click', () => resume.click());
  const map = button('pause-route-map');
  const nextStage = button('next-stage'), nextTrack = button('next-button'), choose = button('choose-track');
  const links = document.getElementById('result-links')!;
  const standings = document.getElementById('result-standings')!;
  const copy = document.getElementById('overlay-copy')!;
  let primary = resume;
  const overlay = document.getElementById('race-overlay')!;
  const reader = document.getElementById('result-reader')!;
  const title = overlay.querySelector('#overlay-title');
  const victory = () => title?.getAttribute('data-outcome') === 'victory';
  let celebrated: object | null = null;
  const confetti = createVictoryConfetti({ calm, quality,
    active: () => document.body.dataset.phase === 'finished' });
  // Short portrait Chromium can scroll the page instead of the focused reader.
  // Keep driving shortcuts out and handle directional scrolling on the reader.
  reader.addEventListener('keydown', event => {
    if (event.target !== reader || !['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Enter'].includes(event.key)) return;
    event.stopPropagation();
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        !(reader.scrollHeight > reader.clientHeight)) return;
    const max = reader.scrollHeight - reader.clientHeight;
    let top: number;
    switch (event.key) {
      case 'Home': top = 0; break;
      case 'End': top = max; break;
      case 'ArrowUp': top = reader.scrollTop - 40; break;
      case 'ArrowDown': top = reader.scrollTop + 40; break;
      default: return;
    }
    event.preventDefault();
    reader.scrollTop = Math.max(0, Math.min(max, top));
  });
  const summary = overlay.querySelector('.overlay-summary')!;
  const actions = overlay.querySelector('.overlay-actions')!;
  const rewards = document.getElementById('result-rewards')!;
  const cloud = document.getElementById('result-cloud')!;
  const portraitResults = matchMedia('(max-width: 760px) and (orientation: portrait)');
  function setResultReader(enabled: boolean) {
    if (enabled === overlay.hasAttribute('data-result-reader')) return;
    const focused = document.activeElement;
    const movingFocus = focused instanceof HTMLElement && [summary, rewards, cloud].some(node => node.contains(focused));
    // Use the existing live receipt and account controls, not a second copy.
    if (enabled) reader.append(summary, rewards, cloud);
    else {
      reader.after(summary);
      actions.prepend(rewards);
      actions.append(cloud);
    }
    reader.hidden = !enabled;
    overlay.toggleAttribute('data-result-reader', enabled);
    if (movingFocus && focused instanceof HTMLElement) focused.focus({ preventScroll: true });
  }
  function syncResultReader() {
    setResultReader(portraitResults.matches && document.body.matches('[data-phase="finished"]:not([data-tutorial], [data-fold-axis])'));
  }
  portraitResults.addEventListener('change', syncResultReader);
  window.addEventListener('foldablelayoutchange', syncResultReader);
  const widePodium = matchMedia('(min-width: 1200px) and (min-height: 850px) and (pointer: fine) and (forced-colors: none)');
  function setDesktopRail(enabled: boolean) {
    if (overlay.hasAttribute('data-action-rail') === enabled) return;
    const focused = document.activeElement;
    // Use the native buttons in their visual left-to-right order instead of
    // CSS order or tabindex, which would put the tab route out of sequence.
    overlay.toggleAttribute('data-action-rail', enabled);
    if (enabled) links.after(again, nextStage, nextTrack);
    else resume.after(nextStage, nextTrack, again);
    if (focused instanceof HTMLElement && [again, nextTrack, nextStage].some(node => node === focused))
      focused.focus({ preventScroll: true });
  }
  function syncDesktopRail() {
    setDesktopRail(widePodium.matches && document.body.dataset.phase === 'finished' &&
      !document.body.matches('[data-fold-axis], [data-tutorial]') &&
      victory() && !nextTrack.hidden);
  }
  widePodium.addEventListener('change', syncDesktopRail);
  window.addEventListener('foldablelayoutchange', syncDesktopRail);
  function setPrimary(action: HTMLButtonElement) {
    delete primary.dataset.primaryAction;
    primary = action;
    primary.dataset.primaryAction = '';
  }
  return {
    relabelPause(pausedTrack: string | null) {
      const paused = pausedTrack !== null;
      if (paused) setTextIfChanged(overlay.querySelector<HTMLElement>('.overlay-route')!, trackName(pausedTrack, getLocale()));
      const action = t(paused ? 'resume.aria' : 'pause.aria');
      pauseTool.setAttribute('aria-label', action);
      pauseTool.title = paused ? `${action} · Esc` : t('pause.title');
    },
    pause(practice: boolean, mode: string) {
      setResultReader(false);
      setDesktopRail(false);
      resume.dataset.i18nAriaLabel = practice ? 'tutorial.resume.aria' : 'resume.aria';
      resume.querySelector<HTMLElement>('span')!.dataset.i18n = practice ? 'tutorial.resume.label' : 'resume.label';
      applyI18n(resume.parentElement!);
      resume.hidden = false;
      pauseClose.hidden = practice;
      again.hidden = leave.hidden = practice;
      photo.hidden = practice || mode !== 'free';
      const streaming = document.getElementById('race-route-map')?.hasAttribute('data-streaming');
      map.hidden = practice || mode === 'endless' && !streaming;
      map.dataset.i18n = streaming ? 'route.viewSection' : 'route.viewFull';
      map.textContent = t(map.dataset.i18n);
      nextStage.hidden = nextTrack.hidden = links.hidden = standings.hidden = true;
      copy.hidden = false;
      setPrimary(resume);
      if (!document.querySelector('dialog[open]')) resume.focus({ preventScroll: true });
    },
    finish(settlement: Settlement, race: FinishedRace) {
      if (race.result !== celebrated && crossedFinishLine(race.result) && finishCrowdCheers(race)) {
        celebrated = race.result;
        confetti.start();
      }
      syncResultReader();
      setDesktopRail(false);
      resume.hidden = pauseClose.hidden = leave.hidden = photo.hidden = map.hidden = true;
      again.hidden = links.hidden = false;
      nextStage.hidden = !settlement.intermediateStage;
      nextTrack.hidden = !settlement.next;
      if (settlement.next) nextTrack.dataset.next = settlement.next;
      setPrimary(settlement.intermediateStage ? nextStage : settlement.next ? nextTrack :
        settlement.series.cup || race.mode === 'free' ? choose : again);
    },
    focus() {
      syncDesktopRail(); reader.scrollTop = 0; primary.focus({ preventScroll: true });
    },
  };
}
