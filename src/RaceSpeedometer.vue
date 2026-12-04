<script setup lang="ts">
import { computed } from 'vue';
import { playerHitView } from './item-ui.ts';

const hit = computed(() => playerHitView.emp > 0 ? 'emp' : playerHitView.freeze > 0 ? 'freeze' : undefined);
// Stable per-segment geometry; the live HUD still changes only the original active prefix.
const tickStyles = Array.from({ length: 24 }, (_, index) => ({ '--motorsport-tick-angle': `${-70 + index * 140 / 23}deg` }));
</script>

<template>
  <!-- Each effect's gauge look is in src/debuff/<effect>/<effect>.css; `.speed-hit-arc` is theirs to light. -->
  <div class="speedometer" :data-debuff="hit" :data-phase="hit && playerHitView[`${hit}Phase`] || undefined" :data-calm="hit ? playerHitView.calm : undefined">
    <div class="speed-number"><strong id="speed">0</strong><span>KM/H</span></div>
    <div class="speed-ticks" aria-hidden="true">
      <svg class="speed-dial" viewBox="0 0 200 110" preserveAspectRatio="none">
        <defs>
          <linearGradient id="speed-reference-gradient">
            <stop stop-color="var(--speed-rim-low, #55eaff)"/>
            <stop offset=".62" stop-color="var(--speed-rim-crown, #d9ffff)"/>
            <stop offset=".84" stop-color="var(--speed-rim-warm, #ffb52d)"/>
            <stop offset="1" stop-color="var(--speed-rim-end, #ff7920)"/>
          </linearGradient>
        </defs>
        <path d="M14.5 68.9 A91 91 0 0 1 185.5 68.9"/>
        <path class="speed-reference-rim" d="M11.7 67.9 A94 94 0 0 1 188.3 67.9"/>
        <path class="speed-reference-inner" d="M33.3 75.7 A71 71 0 0 1 166.7 75.7"/>
        <path class="speed-hit-arc" d="M14.5 68.9 A91 91 0 0 1 185.5 68.9" pathLength="100"/>
        <path id="speed-needle" d="M100 14V5"/>
      </svg>
      <i v-for="(style, index) in tickStyles" :key="index" :style="style"></i>
    </div>
    <span class="speed-caption" id="speed-caption">READY FOR TAKEOFF</span>
  </div>
</template>

<style scoped>
/* Barlow Condensed's digits have different advances even with the tabular request.
   Use a fixed slot with headroom for wide digits, retaining the shared -2px tracking.
   Do not let intrinsic text width move KM/H when the displayed value changes. */
.speed-number > strong { inline-size: calc(3ch + .14em - 6px); min-inline-size: 0; text-align: end; flex-shrink: 0; white-space: nowrap; }
/* Tight, scale-relative outline reads on snow without masking the active sprint/debuff fill.
   Paint stroke first to preserve the glyph interior; no filter or layout changes. */
.speed-number > strong { -webkit-text-stroke: .025em #081629; paint-order: stroke fill; }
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
