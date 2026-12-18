<script setup lang="ts">
import { RACE_TRACKS } from './game.js';
import MotorsportArtIcon from './MotorsportArtIcon.vue';
import CollectibleIcon from './CollectibleIcon.vue';
import { careerMedalIcon } from './collectible-icons.ts';
import './dialog-interior.css';
import CloudSavePanel from './CloudSavePanel.vue';
import CloseButton from './CloseButton.vue';
import ChallengeMedals from './ChallengeMedals.vue';
import HistoryRouteOverview from './HistoryRouteOverview.vue';
import { historySections, historyView } from './history-view-state.ts';

const tabLabels = {
  races: ['nav.history', 'History', 'history', '≡'], daily: ['daily.title', 'Daily challenge', 'daily', '◷'],
  medals: ['medal.title', 'Medals', 'trophy', '★'], cloud: ['cloud.title', 'Cloud save', 'cloud', '☁︎'],
} as const;
const MEDALS = [['first-win', 'First victory', 'Win your first race'], ['clean-run', 'Clean run', 'Finish without a collision'], ['perfect-five', 'Perfect flight', 'Five PERFECT LINEs in one race'], ['nitro-chain', 'Triple burst', 'Chain three NITRO charges']] as const;
const medalIcons = Object.fromEntries(MEDALS.map(([id]) => [id, careerMedalIcon(id)]));
</script>

<template>
  <dialog id="history-screen" class="history-screen motorsport-interior" data-scroll-cue aria-labelledby="history-title">
    <header class="history-heading"><h2 id="history-title" data-i18n="nav.progress">Progress</h2><CloseButton id="history-close" label="Close history" data-i18n-aria-label="history.close" /></header>
    <div id="history-tabs" class="history-tabs dialog-section-nav" role="tablist" aria-labelledby="history-title">
      <button v-for="section in historySections" :key="section" :id="`history-tab-${section}`" type="button"
        role="tab" :tabindex="historyView.section === section ? 0 : -1" :aria-selected="historyView.section === section"
        :aria-controls="`history-panel-${section}`">
        <MotorsportArtIcon :name="tabLabels[section][2]" :size="24" :fallback="tabLabels[section][3]" />
        <span :data-i18n="tabLabels[section][0]">{{ tabLabels[section][1] }}</span>
      </button>
    </div>
    <div class="history-content" data-scroll-cue>
      <section id="history-panel-races" role="tabpanel" aria-labelledby="history-tab-races" :hidden="historyView.section !== 'races'">
        <div class="dialog-interior-card history-records">
          <div class="history-route-filters">
            <label class="history-filter">
              <span data-i18n="history.track">Track</span>
              <select id="history-track" aria-label="History track" data-i18n-aria-label="history.trackAria">
                <option v-for="(track, id) in RACE_TRACKS" :key="id" :value="id">{{ track.name }}</option>
                <option value="harbor-circuit">Harbor Circuit</option>
              </select>
            </label>
            <HistoryRouteOverview v-if="historyView.section === 'races' && historyView.previewTrack" :track="historyView.previewTrack" />
          </div>
          <p id="history-empty" data-i18n="history.empty" :hidden="!historyView.historyEmpty">No runs here yet. Finish a race to start your history.</p>
          <div id="history-runs" class="history-runs">
            <details v-for="(run, i) in historyView.historyRuns" :key="i" class="history-run">
              <summary>
                <span v-for="(field, j) in run.fields" :key="j">{{ field }}</span>
                <b v-if="run.best" class="history-best">{{ run.bestLabel }}</b>
              </summary>
              <p>{{ run.detail }}</p>
            </details>
          </div>
        </div>
        <figure class="history-trend dialog-interior-card" :hidden="!historyView.trendVisible">
          <figcaption id="history-trend-label">{{ historyView.trendLabel }}</figcaption>
          <svg id="history-chart" viewBox="0 0 500 80" role="img" aria-labelledby="history-trend-label">
            <polyline :points="historyView.trendPolyPoints"/>
            <circle v-for="(point, i) in historyView.trendCircles" :key="i" :cx="point.x" :cy="point.y" r="3">
              <title>{{ point.title }}</title>
            </circle>
          </svg>
        </figure>
        <p id="career-summary" class="career-summary">{{ historyView.careerSummary }}</p>
        <section class="history-extra dialog-interior-card" id="mode-history" aria-labelledby="mode-history-title">
          <h3 id="mode-history-title" data-i18n="mode.historyTitle">Challenge records</h3>
          <p class="mode-history-disclaimer" id="mode-history-notice" data-i18n="mode.historyNotice">Personal challenge results do not award Career stars or official medals.</p>
          <label class="history-filter mode-history-filter"><span data-i18n="mode.historyFilter">Mode</span>
            <select id="mode-history-filter" aria-label="Challenge history mode" data-i18n-aria-label="mode.historyFilterAria">
              <option value="all" data-i18n="mode.historyAll">All modes</option>
              <option value="custom" data-i18n="mode.custom">Custom Race</option>
              <option value="eventlab" data-i18n="mode.eventlab">Event Lab</option>
              <option value="time" data-i18n="mode.time">Time Attack</option>
              <option value="gauntlet" data-i18n="mode.gauntlet">Obstacle Run</option>
              <option value="checkpoint" data-i18n="mode.checkpoint">Checkpoint Rush</option>
              <option value="cup" data-i18n="mode.cup">Championship Cup</option>
              <option value="stunt" data-i18n="mode.stunt">Stunt Attack</option>
              <option value="endless" data-i18n="mode.endless">Endless Highway</option>
              <option value="elimination" data-i18n="mode.elimination">Elimination</option>
            </select>
          </label>
          <p id="mode-history-empty" data-i18n="mode.historyEmpty" :hidden="!historyView.modeHistoryEmpty">Complete a Custom Race or Time Attack to save a personal record.</p>
          <div id="mode-history-runs" class="mode-history-runs"><p v-for="(run, i) in historyView.modeRuns" :key="i" :data-mode="run.mode" :data-personal-best="String(run.personalBest)" :data-ghost="String(run.ghost)">{{ run.text }}</p></div>
        </section>
      </section>
      <section id="history-panel-daily" role="tabpanel" aria-labelledby="history-tab-daily" :hidden="historyView.section !== 'daily'">
        <section id="daily-challenge" class="history-extra history-first" aria-labelledby="daily-title">
          <div class="dialog-interior-card history-daily-hero">
            <div>
              <h3 id="daily-title" data-i18n="daily.today">Today's course</h3>
              <p id="daily-status" hidden>{{ historyView.dailyStatus }}</p>
              <template v-if="historyView.dailyCourse">
                <strong class="history-daily-name">{{ historyView.dailyCourse.name }}</strong>
                <span class="history-daily-modifier">{{ historyView.dailyCourse.modifier }}</span>
              </template>
            </div>
            <HistoryRouteOverview v-if="historyView.section === 'daily' && historyView.dailyCourse" :track="historyView.dailyCourse.track" />
            <p class="history-daily-note" data-i18n="daily.isolation">Daily runs stay on this board, separate from race records and ghosts.</p>
            <button id="daily-start" class="controls-reset" data-i18n="daily.start" aria-describedby="daily-status" :disabled="historyView.dailyStartDisabled">Start daily challenge</button>
          </div>
          <section class="dialog-interior-card history-daily-board" aria-labelledby="history-board-title">
            <h4 id="history-board-title" data-i18n="daily.board">Daily board</h4>
            <div id="daily-board">
              <ol v-if="historyView.dailyBoard.length" class="history-daily-ranks" role="list">
                <li v-for="(run, i) in historyView.dailyBoard" :key="i">
                  <span class="history-daily-rank" aria-hidden="true">{{ i + 1 }}</span>
                  <strong>{{ run.time }}</strong><span>{{ run.finish }}</span><span>{{ run.style }}</span>
                </li>
              </ol>
              <p v-show="!historyView.dailyBoard.length" data-i18n="daily.empty">No challenge runs recorded yet today.</p>
            </div>
          </section>
        </section>
      </section>
      <section id="history-panel-medals" role="tabpanel" aria-labelledby="history-tab-medals" :hidden="historyView.section !== 'medals'">
        <section class="history-extra history-first dialog-interior-card" aria-labelledby="achievements-title">
          <div class="history-medals-summary">
            <MotorsportArtIcon name="trophy" :size="24" fallback="★" />
            <h3 id="achievements-title" data-i18n="medal.title">Medals</h3>
            <p id="achievement-status">{{ historyView.achievementStatus }}</p>
            <progress :max="MEDALS.length" :value="historyView.awardedMedalCount" aria-labelledby="achievement-status" />
          </div>
          <ul id="achievement-list" class="achievement-list">
            <li v-for="[id, name, detail] in MEDALS" :key="id" :data-medal="id" :class="{ 'is-awarded': Boolean(historyView.medalAwards[id]) }">
              <CollectibleIcon v-if="medalIcons[id]" :name="medalIcons[id]" />
              <MotorsportArtIcon v-else name="trophy" fallback="★" />
              <div><strong :data-i18n="`medal.${id}`">{{ name }}</strong><span :data-i18n="`medal.${id}.detail`">{{ detail }}</span></div>
              <small>{{ historyView.medalAwards[id] ?? historyView.medalNotAwarded }}</small>
            </li>
          </ul>
        </section>
        <ChallengeMedals />
      </section>
      <section id="history-panel-cloud" role="tabpanel" aria-labelledby="history-tab-cloud" :hidden="historyView.section !== 'cloud'">
        <CloudSavePanel />
      </section>
    </div>
  </dialog>
</template>
<style src="./history-panel.css"></style>
