import { closeModeGalleryAfterEditor, setupModeGallery } from './race-mode-gallery-ui.ts';
import { focusLobbyTrack, refreshCopiedRouteMaps, renderLobbyTrackArt, setupLobbyPickers } from './race-lobby-ui.ts';
import { setupTrackPackUI } from './track-pack-ui.ts';
import { setupTrackLoading } from './track-loading-ui.ts';
import type { StartupTrackReport } from './startup-track-pack.ts';
import { setupTrackLoadTelemetry } from './track-load-telemetry.ts';
import { CIRCUIT_ID } from './circuit-track.ts';
import { homeTrackStatus, isUpcomingTrack, upcomingTrackInfo, upcomingTrackName, type PreviewTrackId, type UpcomingTrackId } from './upcoming-tracks.ts';
import { stage2PreviewRequest } from './stage2-tracks.ts';
import { raceTrack } from './race-tracks.ts';
import { t, trackName, getLocale } from './i18n.ts';
import { RACE_TRACKS } from './game.js';
import { RULE_PRESETS } from './race-config.ts';
import { DEFAULT_RULES, lobbyDriverLabel, lobbyStartState, modeEligibility, ruleConflicts } from './mode-setup.ts';
import { showRaceRulesSummary } from './mode-rules-summary-ui.ts';
import { itemRuleValue } from './item-ui.ts';
import { createCup, nextCupGrid, type CupState } from './championship-cup.ts';
import { loadRecentCustom } from './recent-custom.ts';
import { refreshCustomSelects } from './custom-select.ts';
import { createRouteMap, hasStreamingRouteMap } from './route-map.ts';
import { timeString } from './time-format.ts';
import { setupEventLabUI } from './event-lab-ui.ts';
import type { GhostRun } from './ghost.ts';
import { racePresentationFor, racePresentationView, updateRaceSetup } from './race-presentation-ui.ts';
import type { VisualPreset } from './race-session.ts';
import { bootHomeTrack, lastHomeTrack, rememberLastHomeTrack, restoreHomeTrack, withoutRacedQuery } from './last-home-track.ts';

// The simulation race comes from plain-JS game.js; this screen reads its selection fields only.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Race = any;
type RouteMap = ReturnType<typeof createRouteMap> & { trackId?: string; streaming?: boolean };
interface RaceSelectOptions {
  ui: Record<string, HTMLElement>;
  getRace(): Race;
  setRace(race: Race): void;
  /** The Daily Challenge being raced, or null for a normal selection. */
  getDaily(): unknown;
  clearDaily(): void;
  createRace(trackId?: string, config?: unknown, presentation?: { visualPreset: VisualPreset }, nextGrid?: readonly string[]): Race;
  unlockedTracks: Set<string>;
  ghostFor(race: Race): GhostRun | null;
  ghostEnabled(): boolean;
  showHomeStatus(): void;
  refreshPhase(): void;
  clearControls(): void;
  cueUi(): void;
  reducedMotion: MediaQueryList;
  getGraphics(): { quality: 'low' | 'medium' | 'high'; ultra: boolean };
  onTrackChange?(id: string): void;
  showUpcoming3D(id: PreviewTrackId | null): boolean;
  /** Local all-unlocked server only: a Coming Soon card whose race runtime is finished starts like a playable track. */
  isUpcomingEnterable(id: string): boolean;
}
type RuleKey = 'rivals' | 'traffic' | 'difficulty' | 'items' | 'activeItems' | 'itemRules' | 'collision' | 'hazards' | 'stages' | 'bonusGates' | 'riskLines' | 'themes';
const LAST_MODE_KEY = 'skyline-rush-last-mode'; // tab-only; Event Lab needs its course, so it is not restored
const RESETTABLE_MODES = new Set(['custom', 'free', 'time', 'gauntlet', 'checkpoint', 'cup', 'stunt', 'circuit']);

/** Home-screen race selection: mode, custom rules, track picker, route maps and the remembered track. */
export function setupRaceSelectUI(options: RaceSelectOptions) {
  const { ui, getRace, setRace, unlockedTracks } = options;
  const $ = <T extends Element = HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;
  const trackButtons = (): HTMLButtonElement[] => [...document.querySelectorAll<HTMLButtonElement>('button[data-track]')];
  const upcomingButtons = (): HTMLButtonElement[] => [...document.querySelectorAll<HTMLButtonElement>('button[data-upcoming-track]')];
  const ruleInputs = (): HTMLInputElement[] => [...document.querySelectorAll<HTMLInputElement>('[data-race-rule]')];
  let selectedMode = 'classic';
  const trackLoading = setupTrackLoading();
  const loadMetrics = setupTrackLoadTelemetry(() => getRace().trackId);
  // Preview-only selection is deliberately separate from the playable Race state.
  let upcomingSelection: PreviewTrackId | null = null;
  const raceRules: Record<RuleKey, unknown> = { ...DEFAULT_RULES };
  const cupCount = (): number => Number($<HTMLSelectElement>('#cup-length').value);
  const eventLab = setupEventLabUI({ ...options, select: next => {
    closeModeGalleryAfterEditor();
    selectedMode = 'eventlab'; upcomingSelection = null; options.clearDaily(); setRace(next); showTracks(); options.refreshPhase();
  } });
  const selectedRace = (trackId: string): Race => selectedMode === 'circuit' ? options.createRace(CIRCUIT_ID, { mode: 'circuit', laps: Number($<HTMLSelectElement>('#circuit-laps').value) }) : selectSprint(trackId === CIRCUIT_ID ? 'coast' : trackId);
  const selectSprint = (trackId: string): Race => selectedMode === 'eventlab' ? eventLab.selectedRace(trackId) : selectedMode === 'classic' ? options.createRace(trackId) : options.createRace(trackId, { mode: selectedMode, ...raceRules,
    ...(selectedMode === 'cup' && unlockedTracks.size >= cupCount() && unlockedTracks.has(trackId)
      ? { cupTracks: createCup([...unlockedTracks], trackId, cupCount()).tracks } : {}),
    ...(selectedMode === 'gauntlet' ? { hazardTier: $<HTMLSelectElement>('#hazard-tier').value, layout: $<HTMLSelectElement>('#gauntlet-layout').value } : {}),
    ...(selectedMode === 'time' && $<HTMLInputElement>('#clean-trial').checked ? { clean: true } : {}),
    ...(selectedMode === 'stunt' ? { duration: Number($<HTMLSelectElement>('#stunt-duration').value) } : {}) }, racePresentationFor(selectedMode, trackId));

  let raceRouteMap: RouteMap | undefined;
  const trackRouteMaps = new Map<string, RouteMap>();
  function mountRouteMap(id: string): void {
    if (trackRouteMaps.has(id)) return;
    const slot = document.querySelector<HTMLElement>(`[data-upcoming-track="${id}"] .track-route-map`);
    if (!slot) return;
    const map = createRouteMap(id);
    slot.replaceChildren(map.element);
    slot.dataset.theme = id;
    trackRouteMaps.set(id, map);
  }
  function ensureRouteMaps(): void {
    const race = getRace();
    for (const button of trackButtons()) {
      if (trackRouteMaps.has(button.dataset.track!)) continue;
      const map = createRouteMap(button.dataset.track!);
      button.querySelector('.track-route-map')!.append(map.element);
      button.querySelector<HTMLElement>('.track-route-map')!.dataset.theme = button.dataset.track;
      trackRouteMaps.set(button.dataset.track!, map);
    }
    for (const button of upcomingButtons()) {
      mountRouteMap(button.dataset.upcomingTrack!);
    }
    const streaming = hasStreamingRouteMap(race.trackId, race.mode);
    if (!raceRouteMap || raceRouteMap.trackId !== race.trackId || raceRouteMap.streaming !== streaming) {
      raceRouteMap?.destroy();
      raceRouteMap = createRouteMap(race.trackId, { live: true, streaming });
      raceRouteMap.trackId = race.trackId;
      raceRouteMap.streaming = streaming;
      $('#race-route-map').toggleAttribute('data-streaming', streaming);
      $('#race-route-map').replaceChildren(raceRouteMap.element, $('#race-route-map > .progress-bar')); // the distance caption stays under the map
      $('#race-route-map').dataset.theme = race.trackId;
    }
  }
  function refreshTrackLabels(): void {
    for (const button of trackButtons()) button.querySelector('strong')!.textContent = trackName(button.dataset.track!, getLocale());
    for (const button of upcomingButtons()) button.querySelector('strong')!.textContent = upcomingTrackName(button.dataset.upcomingTrack as UpcomingTrackId, getLocale());
    for (const option of $<HTMLSelectElement>('#history-track').options) option.textContent = trackName(option.value, getLocale());
    $<HTMLSelectElement>('#locale-select').value = getLocale();
  }

  function renderModeRules(): void {
    $<HTMLButtonElement>('#rules-restore').hidden = !RESETTABLE_MODES.has(selectedMode);
    for (const button of document.querySelectorAll<HTMLElement>('button[data-race-mode]'))
      button.setAttribute('aria-pressed', String(button.dataset.raceMode === selectedMode));
    $('#race-mode-rules').hidden = !['custom', 'free'].includes(selectedMode);
    $('#sprint-stages-setting').hidden = selectedMode !== 'custom';
    $('#gauntlet-rules').hidden = selectedMode !== 'gauntlet';
    $('#time-trial-rules').hidden = selectedMode !== 'time';
    $('#cup-rules').hidden = selectedMode !== 'cup';
    $('#circuit-rules').hidden = selectedMode !== 'circuit';
    $<HTMLButtonElement>('#lobby-tracks-toggle').disabled = selectedMode === 'circuit';
    $('#stunt-rules').hidden = selectedMode !== 'stunt';
    $('#bonus-gates-rule').hidden = !['stunt', 'checkpoint'].includes(selectedMode);
    const recent = selectedMode === 'custom' ? loadRecentCustom().filter(entry => unlockedTracks.has(entry.trackId)) : [];
    $('#recent-custom').hidden = recent.length === 0;
    $('#recent-custom-runs').replaceChildren(...recent.map((entry, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.recent = String(index);
      button.textContent = t('mode.recentSetup', { track: trackName(entry.trackId, getLocale()),
        rivals: entry.config.rivals, traffic: t('mode.' + entry.config.traffic) });
      return button;
    }));
    $('#race-mode-rules > summary').textContent = t(selectedMode === 'free' ? 'mode.freeOptions' : 'mode.rules');
    for (const button of document.querySelectorAll<HTMLElement>('[data-race-preset]'))
      button.setAttribute('aria-pressed', String(!getRace().config.activeItems && Object.entries(RULE_PRESETS[button.dataset.racePreset as keyof typeof RULE_PRESETS]).every(([key, value]) => getRace().config[key] === value)));
    $('#lobby-mode-name').textContent = t('mode.' + selectedMode);
    const description = t('mode.description.' + selectedMode);
    $('#mode-description').textContent = description;
    $('#mode-gallery-description').textContent = description;
    renderSetupRow();
  }
  // 10A rules row: what this race will use, what it saves, and why a setting cannot apply here.
  function renderSetupRow(): void {
    const race = getRace(), daily = !!options.getDaily();
    showRaceRulesSummary($('#mode-rules-summary'), race.config, t);
    $('#mode-eligibility').textContent = t('mode.eligibility.' + modeEligibility(selectedMode, { daily }));
    const conflicts = ruleConflicts(selectedMode, raceRules, { unlocked: unlockedTracks.size, cupCount: cupCount() });
    $('#mode-conflicts').textContent = conflicts.map(c => t(c.reason, c.params)).join(' · ');
    const difficulty = $<HTMLSelectElement>('[data-race-rule="difficulty"]');
    difficulty.disabled = conflicts.some(c => c.rule === 'difficulty');
    refreshCustomSelects();
  }
  function renderTrackButtons(race: Race): void {
    // Solo sessions show elapsed time rather than a false "01 / 04" ranking.
    const solo = race.rivals.length === 0;
    $('.route-drivers').textContent = lobbyDriverLabel(race.rivals.length, Boolean(upcomingSelection), t);
    $('.position-stat .stat-label').textContent = t(solo ? 'mode.' + race.mode : 'race.position');
    $('.position-stat > div > span').textContent = solo ? '' : '/ ' + String(race.rivals.length + 1).padStart(2, '0');
    if (race.phase === 'ready') ui.position!.textContent = solo ? '—' : String(race.rivals.length + 1).padStart(2, '0');
    ui.leaderboard!.hidden = solo;
    ensureRouteMaps(); refreshTrackLabels();
    for (const button of trackButtons()) {
      const id = button.dataset.track!;
      const locked = homeTrackStatus(id, unlockedTracks) === 'locked';
      button.disabled = false; // Locked courses still have selectable Home previews.
      button.classList.toggle('is-locked', locked);
      button.setAttribute('aria-pressed', String(!upcomingSelection && id === race.trackId));
      const status = locked ? 'locked' : !upcomingSelection && id === race.trackId ? 'selected' : 'available';
      button.dataset.trackState = status;
      button.querySelector('small')!.textContent = t(status === 'available' ? 'track.open' : `track.${status}`);
      const previous = Object.keys(RACE_TRACKS)[Object.keys(RACE_TRACKS).indexOf(id) - 1]!;
      button.title = button.disabled ? t('mode.description.endless') : locked ? t('track.unlockHint', { track: trackName(previous, getLocale()) }) : t(`track.note.${id}`);
    }
    for (const button of upcomingButtons()) {
      const id = button.dataset.upcomingTrack as UpcomingTrackId;
      const entered = options.isUpcomingEnterable(id);
      button.disabled = false; // Even preview-only maps can be selected for the Home showcase.
      const status = !entered ? 'preview' : !upcomingSelection && id === race.trackId ? 'selected' : 'available';
      button.dataset.trackState = status;
      button.setAttribute('aria-pressed', String(entered && !upcomingSelection ? id === race.trackId : id === upcomingSelection));
      button.querySelector('small')!.textContent = t(status === 'preview' ? 'lobby.preview' : status === 'selected' ? 'track.selected' : 'track.open');
      button.title = t('track.comingSoonInfo', { track: upcomingTrackName(id, getLocale()) });
    }
  }
  const canRace = (trackId: string): boolean => !upcomingSelection && (getRace().mode === 'circuit' && trackId === CIRCUIT_ID || playable(trackId));
  // An enterable Coming Soon card (dev-unlocked only) is raceable without joining the unlock catalog.
  // A stale saved unlock never makes a Coming Soon card playable in a release.
  function playable(id: string): boolean { return isUpcomingTrack(id) ? options.isUpcomingEnterable(id) : unlockedTracks.has(id); }
  function renderRouteInfo(race: Race): void {
    const daily = options.getDaily();
    const startButton = ui['start-button'] as HTMLButtonElement;
    const upcoming = upcomingSelection ? upcomingTrackInfo(upcomingSelection) : null;
    const name = upcomingSelection ? upcomingTrackName(upcomingSelection, getLocale()) : trackName(race.trackId, getLocale());
    const tracks = Object.keys(RACE_TRACKS);
    const trackIndex = tracks.indexOf(race.trackId);
    const next = tracks[trackIndex + 1];
    const { disabled, trackStatusKey, startLabelKey: labelKey, accessNote } = lobbyStartState({
      canRace: canRace(race.trackId), daily: Boolean(daily), mode: selectedMode,
      unlocked: unlockedTracks.size, cupCount: cupCount(),
      previousTrackName: trackName(tracks[trackIndex - 1]!, getLocale()), previewName: upcoming ? name : null,
    }, t);
    startButton.disabled = disabled;
    $('#lobby-track-name').textContent = name;
    renderLobbyTrackArt(upcomingSelection ?? race.trackId);
    $('#intro').dataset.lobbyTrack = upcomingSelection ?? race.trackId;
    $('#lobby-track-status').textContent = t(trackStatusKey);
    const actionLabel = startButton.querySelector<HTMLElement>('span')!;
    actionLabel.dataset.i18n = labelKey;
    actionLabel.textContent = t(labelKey);
    startButton.setAttribute('aria-label', upcoming ? t('track.comingSoonInfo', { track: name }) : t(labelKey));
    const teaser = $('#upcoming-scene');
    const live3D = options.showUpcoming3D(upcomingSelection);
    teaser.hidden = !upcoming || live3D;
    $('#upcoming-scene-fallback').textContent = t('track.previewFallback');
    const sceneImage = document.querySelector<HTMLImageElement>('#upcoming-scene-image')!;
    if (upcoming) sceneImage.src = `${import.meta.env.BASE_URL}${upcoming.image}`;
    else sceneImage.removeAttribute('src');
    trackLoading.observe(upcomingSelection ?? race.trackId, race.phase === 'ready', upcoming && !live3D ? sceneImage : undefined);
    startButton.setAttribute('aria-describedby', startButton.disabled ? 'lobby-access-note' : 'track-note');
    $('.start-hint').hidden = startButton.disabled;
    $('#track-length').textContent = upcoming ? t('track.previewLength', { km: upcoming.length / 1000 }) : race.endless ? t('mode.endlessRoute') : race.mode === 'circuit' ? t('circuit.length', { laps: race.config.laps, km: race.length / 1000 }) : t('track.sprint', { km: Math.round(raceTrack(race.trackId)!.length / 100) / 10 });
    $('#lobby-race-distance').textContent = $('#track-length').textContent;
    $('#lobby-access-note').textContent = accessNote;
    $('#lobby-access-note').hidden = !accessNote;
    const nextUnlock = !upcoming && next && !unlockedTracks.has(next) && race.mode === 'classic' && !race.modifier
      ? t('track.unlockNext', { track: name, next: trackName(next, getLocale()) }) : '';
    $('#track-note').textContent = [t(`track.note.${upcomingSelection ?? race.trackId}`), nextUnlock].filter(Boolean).join(' ');
    const route = (upcoming ? name : race.modifier ? t('route.daily', { track: name, modifier: t(`modifier.${race.modifier}`) }) : race.mode !== 'classic' ? `${t('mode.' + race.mode)} · ${name}` : name).toUpperCase();
    $('.route-heading').textContent = route;
    $('.overlay-route').textContent = `SKYLINE RUSH / ${route}`;
    $('#world').setAttribute('aria-label', upcoming ? t('track.comingSoonInfo', { track: name }) : t('world.aria', { track: name }));
  }
  function showGhost(race: Race): void {
    const ghost = options.ghostFor(race);
    const track = trackName(race.trackId, getLocale());
    if (upcomingSelection) { $('#ghost-status').textContent = t('track.comingSoon'); return; }
    $<HTMLInputElement>('#ghost-enabled').checked = options.ghostEnabled();
    $('#ghost-status').textContent = race.modifier ? t('ghost.daily') : ['free', 'endless'].includes(race.mode) ? t('mode.ghostUnavailable') : ghost ? t('ghost.ready', { track, time: timeString(ghost.time) }) : t('ghost.none', { track });
  }
  function showTracks(): void {
    options.showHomeStatus();
    if (options.getDaily() || selectedMode === 'circuit') upcomingSelection = null;
    const race = getRace();
    updateRaceSetup(race);
    racePresentationView.lobbyMode = selectedMode;
    document.body.dataset.raceMode = race.mode;
    renderModeRules();
    renderTrackButtons(race);
    renderRouteInfo(race);
    showGhost(race);
  }
  function changeRaceSelection(): void {
    if (getRace().phase !== 'ready') return;
    options.clearDaily();
    setRace(selectedRace(getRace().trackId));
    showTracks();
    options.refreshPhase();
    options.cueUi();
  }
  function showRuleInputs(): void {
    for (const input of ruleInputs()) {
      const value = raceRules[input.dataset.raceRule as RuleKey];
      if (input.type === 'checkbox') input.checked = value as boolean;
      else input.value = String(input.dataset.raceRule === 'itemRules' ? itemRuleValue(raceRules) : value);
    }
    refreshCustomSelects();
  }

  const previewOnlyTrack = (id: string): PreviewTrackId | null => isUpcomingTrack(id) && !options.isUpcomingEnterable(id) ? id : null;
  function applyTrack(id: string): void {
    if (getRace().phase !== 'ready') return;
    if (id !== (upcomingSelection ?? getRace().trackId)) options.onTrackChange?.(id);
    loadMetrics.select(id);
    upcomingSelection = previewOnlyTrack(id);
    options.clearControls(); options.clearDaily();
    rememberLastHomeTrack(id);
    if (!upcomingSelection) setRace(selectedRace(id));
    showTracks();
    if (isUpcomingTrack(id)) options.refreshPhase();
    options.cueUi();
  }
  const packs = setupTrackPackUI(options.getGraphics);
  setupModeGallery();
  const lobby = setupLobbyPickers(applyTrack, () => upcomingSelection ?? getRace().trackId, packs.stage, packs.downloadSelected, packs.paintSelection, trackLoading.cover);
  for (const button of document.querySelectorAll<HTMLElement>('button[data-race-mode]')) button.addEventListener('click', () => {
    const race = getRace();
    if (race.phase !== 'ready') return;
    if (button.dataset.raceMode === 'eventlab') { eventLab.open(); return; }
    if (button.dataset.raceMode === selectedMode && race.mode === selectedMode && !options.getDaily()) return;
    selectedMode = button.dataset.raceMode!;
    if (selectedMode === 'circuit') upcomingSelection = null; // The circuit mode has its own fixed course.
    changeRaceSelection();
  });
  for (const button of document.querySelectorAll<HTMLElement>('[data-race-preset]')) button.addEventListener('click', () => {
    Object.assign(raceRules, RULE_PRESETS[button.dataset.racePreset as keyof typeof RULE_PRESETS], { collision: 'normal', hazards: 'off', stages: 1, activeItems: false, itemRules: button.dataset.racePreset === 'noitems' ? 'off' : undefined, riskLines: 'on' });
    showRuleInputs();
    changeRaceSelection();
  });
  for (const id of ['hazard-tier', 'gauntlet-layout', 'clean-trial', 'cup-length', 'stunt-duration', 'race-visual-preset', 'circuit-laps']) $(`#${id}`).addEventListener('change', changeRaceSelection);
  $('#rules-restore').addEventListener('click', () => {
    Object.assign(raceRules, DEFAULT_RULES);
    $<HTMLSelectElement>('#hazard-tier').value = 'standard'; $<HTMLInputElement>('#clean-trial').checked = false;
    $<HTMLSelectElement>('#stunt-duration').value = '120'; $<HTMLSelectElement>('#cup-length').value = '3';
    $<HTMLSelectElement>('#gauntlet-layout').value = 'classic'; $<HTMLSelectElement>('#circuit-laps').value = '3';
    showRuleInputs();
    changeRaceSelection();
  });
  $('#recent-custom-runs').addEventListener('click', ({ target }) => {
    const index = Number((target as Element).closest<HTMLElement>('button[data-recent]')?.dataset.recent);
    const entry = loadRecentCustom().filter(item => unlockedTracks.has(item.trackId))[index];
    if (!entry || getRace().phase !== 'ready') return;
    for (const key of Object.keys(raceRules) as RuleKey[]) if (Object.hasOwn(entry.config, key)) raceRules[key] = (entry.config as Record<string, unknown>)[key];
    raceRules.hazards = (entry.config as Record<string, unknown>).hazards ?? 'off'; raceRules.riskLines = (entry.config as Record<string, unknown>).riskLines ?? 'on';
    raceRules.itemRules = entry.config.itemRules; raceRules.activeItems = entry.config.activeItems ?? false;
    showRuleInputs();
    setRace(selectedRace(entry.trackId));
    rememberLastHomeTrack(entry.trackId);
    options.clearDaily(); showTracks(); options.refreshPhase(); options.cueUi();
  });
  for (const input of ruleInputs()) input.addEventListener('change', () => {
    raceRules[input.dataset.raceRule as RuleKey] = input.type === 'checkbox' ? input.checked : ['rivals', 'stages'].includes(input.dataset.raceRule!) ? Number(input.value) : input.value;
    changeRaceSelection();
  });
  function restoreTrack(id: string | null): string {
    const canSelect = (id: string): boolean => isUpcomingTrack(id) ? playable(id) : Object.hasOwn(RACE_TRACKS, id);
    const choice = restoreHomeTrack(id, getRace().trackId, canSelect, isUpcomingTrack);
    loadMetrics.select(choice.upcoming ?? choice.trackId);
    upcomingSelection = choice.upcoming as PreviewTrackId | null;
    setRace(selectedRace(choice.trackId));
    return choice.upcoming ?? choice.trackId;
  }

  // The tab remembers the last raced mode. The Home track preference survives across tabs.
  // The Back to home link can override the saved track for one navigation.
  try {
    const mode = sessionStorage.getItem(LAST_MODE_KEY);
    if (mode && mode !== 'eventlab' && document.querySelector(`button[data-race-mode="${CSS.escape(mode)}"]`)) selectedMode = mode;
  } catch { /* Classic stays the default without storage. */ }
  const search = location.search;
  const restoredTrack = restoreTrack(bootHomeTrack(search, lastHomeTrack(), playable));
  const cleaned = withoutRacedQuery(search);
  if (cleaned !== search) history.replaceState(history.state, '', `${location.pathname}${cleaned}${location.hash}`);
  upcomingSelection = stage2PreviewRequest(search)?.id ?? upcomingSelection;

  return {
    recreate: eventLab.recreate,
    disconnectPreviews: lobby.disconnectPreviews,
    selectedRace, previewOnlyTrack, canRace, requireUpdated: packs.requireUpdated,
    prepareStartupTrack: (report: StartupTrackReport) => packs.prepareStartupTrack(upcomingSelection ?? restoredTrack, report),
    selectedMode: (): string => selectedMode,
    isUpcomingSelected: (): boolean => Boolean(upcomingSelection),
    currentTrackId: (): string => upcomingSelection ?? getRace().trackId,
    /** The Daily Challenge always races the Classic rules. */
    selectClassic(): void { upcomingSelection = null; selectedMode = 'classic'; },
    restoreCup(cup: CupState): void {
      upcomingSelection = null;
      selectedMode = 'cup';
      $<HTMLSelectElement>('#cup-length').value = String(cup.tracks.length);
      setRace(options.createRace(cup.tracks[cup.results.length], { mode: 'cup', cupTracks: cup.tracks,
        ...(cup.results[0]?.order.length === 4 ? { rulesVersion: 1, rivals: 3 } : {}) }, undefined, nextCupGrid(cup) ?? undefined));
      showTracks();
    },
    cupCount,
    showTracks, trackLoading,
    applyTrack, focusLobbyTrack,
    ensureRouteMaps,
    /** Live route map for the HUD tick (rebuilt when the track changes). */
    raceRouteMap: (): RouteMap => {
      const { trackId, mode } = getRace();
      if (raceRouteMap?.trackId !== trackId || raceRouteMap?.streaming !== hasStreamingRouteMap(trackId, mode)) ensureRouteMaps();
      return raceRouteMap!;
    },
    relabelRouteMaps(locale: string): void {
      for (const map of [...trackRouteMaps.values(), raceRouteMap]) map?.relabel(locale);
      refreshCopiedRouteMaps();
    },
    restoreLastTrack(id?: string): void {
      if (id && playable(id)) rememberLastHomeTrack(id);
      restoreTrack(lastHomeTrack());
    },
    rememberTrack(_trackId: string): void {
      try { sessionStorage.setItem(LAST_MODE_KEY, selectedMode); } catch { /* Classic stays the default after a reload. */ }
    },
  };
}
