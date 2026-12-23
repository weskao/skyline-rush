<script setup lang="ts">
import { computed } from 'vue';
import { playerHitView } from './item-ui.ts';
import { speedDialAngle, speedDialArc, speedDialIndexMarks, speedDialNeedle, SPEED_DIAL_REDLINE, SPEED_DIAL_SEGMENTS } from './speed-dial-geometry.ts';

const hit = computed(() => playerHitView.emp > 0 ? 'emp' : playerHitView.freeze > 0 ? 'freeze' : undefined);
// The HUD still changes only the original 24-segment active prefix.
const tickStyles = Array.from({ length: SPEED_DIAL_SEGMENTS }, (_, index) =>
  ({ '--motorsport-tick-angle': `${speedDialAngle(index / (SPEED_DIAL_SEGMENTS - 1))}deg` }));
const outerArc = speedDialArc(91);
const baseArc = speedDialArc(84);
const innerArc = speedDialArc(75);
const redlineArc = speedDialArc(75, SPEED_DIAL_REDLINE);
</script>

<template>
  <!-- Each effect's gauge look is in src/debuff/<effect>/<effect>.css; `.speed-hit-arc` is theirs to light. -->
  <div id="live-speedometer" class="speedometer" :data-debuff="hit" :data-phase="hit && playerHitView[`${hit}Phase`] || undefined" :data-calm="hit ? playerHitView.calm : undefined">
    <div id="speedometer-face">
      <div class="speed-number"><strong id="speed">0</strong><span>KM/H</span></div>
      <div class="speed-ticks" aria-hidden="true">
        <svg class="speed-dial" viewBox="0 0 200 110" preserveAspectRatio="none">
          <defs>
            <radialGradient id="speed-housing-paint" cx="50%" cy="36%" r="76%">
              <stop stop-color="#203141"/><stop offset=".58" stop-color="#101d29"/>
              <stop offset="1" stop-color="#070e17"/>
            </radialGradient>
            <linearGradient id="speed-reference-gradient" x1="0" x2="1" y1="0" y2="1">
              <stop stop-color="#1d434c"/>
              <stop offset=".46" stop-color="#638e95"/>
              <stop offset="1" stop-color="#1d3c49"/>
            </linearGradient>
            <linearGradient id="speed-bezel-light">
              <stop stop-color="#83b5cc" stop-opacity=".36"/>
              <stop offset=".5" stop-color="#d4e6f3" stop-opacity=".62"/>
              <stop offset="1" stop-color="#83b5cc" stop-opacity=".36"/>
            </linearGradient>
            <radialGradient id="speed-hot-point">
              <stop stop-color="#fff1bc" stop-opacity=".85"/>
              <stop offset=".45" stop-color="#ffb94c" stop-opacity=".28"/>
              <stop offset="1" stop-color="#ffa02b" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <path class="speed-housing" d="M4 101C0 54 21 22 57 8C82-2 118-2 143 8C179 22 200 54 196 101Q195 109 187 109H13Q5 109 4 101Z"/>
          <path class="speed-bezel-detail" d="M10 103h27l7-4h112l7 4h27"/>
          <path class="speed-reference-rim" :d="outerArc"/>
          <path class="speed-reference-inner" :d="innerArc"/>
          <path class="speed-redline" :d="redlineArc"/>
          <path class="speed-sprint-rim" :d="innerArc" pathLength="100"/>
          <path class="speed-index-marks" :d="speedDialIndexMarks"/>
          <circle class="speed-hot-point" cx="160" cy="35" r="13"/>
          <path class="speed-hit-arc" :d="baseArc" pathLength="100"/>
          <path id="speed-needle" :d="speedDialNeedle"/>
        </svg>
        <i v-for="(style, index) in tickStyles" :key="index" :style="style"></i>
      </div>
    </div>
    <div class="speed-caption" id="speed-caption">READY FOR TAKEOFF</div>
  </div>
</template>

<style scoped>
/* Barlow Condensed's digits have different advances even with the tabular request.
   Use a fixed slot with headroom for wide digits, retaining the shared -2px tracking.
   Do not let intrinsic text width move KM/H when the displayed value changes. */
.speed-number > strong { inline-size: calc(3ch + .14em - 6px); min-inline-size: 0; text-align: end; flex-shrink: 0; white-space: nowrap; }
/* Tight, scale-relative outline reads on snow without masking the active sprint/debuff fill.
   Paint stroke first to preserve the glyph interior; no filter or layout changes. */
/* Preserve a readable edge when the shared face scales down on pocket screens. */
.speed-number > strong { -webkit-text-stroke: max(.8px, .025em) #081629; paint-order: stroke fill; }
.speed-number > span { text-shadow: 0 1px 2px #081629, 0 0 4px #081629; }
.speed-hit-arc { opacity: 0; }
.speedometer[data-debuff] .speed-number { position: relative; }
.speedometer[data-debuff] .speed-number > strong,
.speedometer[data-debuff] .speed-number > span { color: var(--speed-color); }
.speedometer[data-debuff] .speed-dial { stroke: color-mix(in srgb, var(--speed-color) 62%, #33405e); }
.speedometer[data-debuff] #speed-needle { stroke: var(--speed-color); }
.speedometer[data-debuff] .speed-ticks > i.active { background: var(--speed-color); }
.speedometer[data-debuff] .speed-number::after {
  content: "";
  position: absolute;
  inset: auto auto -4px 0;
  width: min(100%, 8rem);
  height: 3px;
  border-radius: 99px;
  background: var(--speed-line);
  pointer-events: none;
  transform-origin: left;
}
:global(body[data-vfx-enabled="false"] .speedometer[data-debuff] .speed-number::after) { animation: none !important; }
</style>
