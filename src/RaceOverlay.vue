<script setup lang="ts">
// Pause / results overlay markup; race-navigation-ui.ts and cloud-ui.ts drive it by id.
import './race-pause-panel.css';
import CloseButton from './CloseButton.vue';
import MotorsportArtIcon from './MotorsportArtIcon.vue';
import SignInButton from './SignInButton.vue';
import { cloudView } from './cloud-view-state.ts';

// On a short portrait viewport Chromium can send End to the page rather than
// the focused nested scroller. Keep keyboard navigation on the visible reader.
function onReaderKey(event: KeyboardEvent) {
  if (event.target !== event.currentTarget || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      (event.key !== 'Home' && event.key !== 'End')) return;
  const reader = event.currentTarget;
  if (!(reader instanceof HTMLElement) || reader.scrollHeight <= reader.clientHeight) return;
  event.preventDefault();
  reader.scrollTo({ top: event.key === 'End' ? reader.scrollHeight : 0, behavior: 'instant' });
}
</script>

<template>
<section class="race-overlay" data-scroll-cue id="race-overlay" aria-labelledby="overlay-title" hidden>
  <div class="overlay-content">
    <div id="result-reader" data-scroll-cue role="group" aria-labelledby="overlay-title" tabindex="0" hidden @keydown="onReaderKey"></div>
    <div class="overlay-summary">
      <span class="overlay-route">SKYLINE RUSH / COASTAL RUN</span>
      <h2 id="overlay-title">Race paused</h2>
      <CloseButton id="pause-overlay-close" label="Close pause menu" data-i18n-aria-label="pause.menuClose" hidden />
      <p id="overlay-copy">The skyline can wait.</p>
      <span id="new-best" class="new-best" data-i18n="result.newBest" hidden>NEW BEST</span>
      <div id="result-stats" class="result-stats" hidden></div>
      <ol id="result-standings" class="result-standings" data-scroll-cue role="list" tabindex="0" data-i18n-aria-label="mode.cupStandings" hidden></ol>
      <div id="result-style" class="result-style" hidden></div>
    </div>
    <div class="overlay-actions">
      <div class="result-rewards" id="result-rewards"></div>
      <div class="overlay-buttons">
        <button class="primary-button" id="resume-button" aria-label="Resume race" data-i18n-aria-label="resume.aria"><span data-i18n="resume.label">Continue racing</span><MotorsportArtIcon name="play" fallback="›" /></button>
        <button class="primary-button next-button" id="next-stage" hidden>Next stage</button>
        <button class="primary-button next-button" id="next-button" hidden><span><span data-i18n="result.next">Next ·</span> <b id="next-track"></b></span><MotorsportArtIcon name="play" fallback="›" /></button>
        <button class="text-button" id="again-button"><span data-i18n="result.again">Race again</span> <MotorsportArtIcon name="retry" fallback="↻" /></button>
        <button type="button" class="text-button" id="pause-leave" data-i18n="leave.action" hidden>Leave race</button>
        <button type="button" class="text-button route-preview-trigger" id="pause-route-map" aria-haspopup="dialog" aria-controls="route-map-preview" data-i18n="route.viewFull" hidden>View course map</button>
        <button type="button" class="text-button" id="photo-open" hidden><MotorsportArtIcon name="camera" :size="22" fallback="▣" /><span data-i18n="photo.open">PHOTO STUDIO</span></button>
        <div class="result-links" id="result-links" hidden><button type="button" class="text-button" id="result-gt-garage" data-i18n="car.gt.openGarage" hidden>Go to Garage</button><button class="text-button" id="choose-track" data-i18n="track.choose">Choose track</button><button class="text-button" data-open-history data-i18n="nav.progress">Progress</button></div>
      </div>
      <div class="result-cloud" id="result-cloud" :hidden="cloudView.resultHidden" :data-state="cloudView.resultState"><p id="result-cloud-status" role="status" aria-live="polite" :aria-busy="cloudView.resultBusy">{{ cloudView.resultText }}</p><SignInButton id="result-cloud-login" label-key="cloud.login" :hidden="cloudView.resultSignInHidden" :disabled="cloudView.resultSignInDisabled">Sign in with Google</SignInButton></div>
    </div>
  </div>
</section>
</template>

<style>
/* Keep placement and clocks in a compact timing strip; styling reads the already settled outcome.
   No changes to receipt height, action order, fold panes, tutorial, or the very short layouts. */
@media (min-width: 380px) and (max-width: 760px) and (orientation: portrait),
       (min-width: 761px) and (max-width: 1000px) and (min-height: 385px) and (max-height: 500px) and (orientation: landscape) {
  body[data-phase="finished"]:not([data-tutorial], [data-fold-axis]) #race-overlay #result-stats:not([hidden]):has(> :nth-child(3):last-child, > :nth-child(4):last-child .result-trophy-art) {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 4px;
  }
  body[data-phase="finished"]:not([data-tutorial], [data-fold-axis]) #race-overlay #result-stats > div { min-width: 0; }
  body[data-phase="finished"]:not([data-tutorial], [data-fold-axis]) #race-overlay #result-stats > div:has(.result-trophy-art) { grid-column: 1 / -1; }
  body[data-phase="finished"]:not([data-tutorial], [data-fold-axis]) #race-overlay #result-stats > div:not(:has(.result-trophy-art)) > span { overflow-wrap: anywhere; }
  @media (forced-colors: none) {
    body[data-phase="finished"]:not([data-tutorial], [data-fold-axis]) #race-overlay #result-stats:has(> :nth-child(3):last-child, > :nth-child(4):last-child .result-trophy-art) {
      background: none;
      box-shadow: none;
      --result-highlight: var(--motorsport-telemetry);
    }
    body[data-phase="finished"]:not([data-tutorial], [data-fold-axis]) #race-overlay #overlay-title[data-outcome="victory"] ~ #result-stats {
      --result-highlight: var(--motorsport-warning);
    }
    body[data-phase="finished"]:not([data-tutorial], [data-fold-axis]) #race-overlay #overlay-title[data-outcome="failed"] ~ #result-stats {
      --result-highlight: #ffaaa3;
    }
    body[data-phase="finished"]:not([data-tutorial], [data-fold-axis]) #race-overlay #result-stats:has(> :nth-child(3):last-child, > :nth-child(4):last-child .result-trophy-art) > div {
      background: var(--motorsport-surface);
      padding: 4px;
      border-radius: 4px;
      border-block-start: 1px solid var(--motorsport-edge);
    }
    body[data-phase="finished"]:not([data-tutorial], [data-fold-axis]) #race-overlay #result-stats:has(> :nth-child(3):last-child, > :nth-child(4):last-child .result-trophy-art) > div:first-child {
      border-block-start-color: var(--result-highlight);
    }
    body[data-phase="paused"]:not([data-tutorial], [data-fold-axis]) #race-overlay .overlay-actions .text-button {
      background: var(--motorsport-control);
      border-color: var(--motorsport-edge);
    }
  }
}
@media (min-width: 761px) and (max-width: 1000px) and (min-height: 385px) and (max-height: 500px) and (orientation: landscape) {
  body[data-phase="finished"]:not([data-tutorial], [data-fold-axis]) #race-overlay #result-stats:not([hidden]):has(> :nth-child(4):last-child .result-trophy-art) {
    grid-template-columns: repeat(3, minmax(0, 1fr)) minmax(80px, 1.4fr);
  }
  body[data-phase="finished"]:not([data-tutorial], [data-fold-axis]) #race-overlay #result-stats > div:has(.result-trophy-art) {
    grid-column: auto;
  }
}
</style>

<style src="./result-clearance.css"></style>

<style src="./result-fullscreen.css"></style>
