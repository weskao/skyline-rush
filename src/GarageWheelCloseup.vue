<script setup lang="ts">
import { computed, inject } from 'vue';
import MotorsportArtIcon from './MotorsportArtIcon.vue';
import { garageWheelCloseup } from './garage-wheel-closeup.ts';

const props = defineProps<{ locale: string }>();
const label = computed(() => props.locale === 'zh-TW' ? '輪框近拍' : 'Wheel close-up');
const cue = inject<(name: string) => void>('game-audio-cue', () => {});
function toggle() {
  garageWheelCloseup.value = !garageWheelCloseup.value;
  cue('ui');
}
</script>

<template>
  <button id="garage-wheel-detail" type="button" :aria-pressed="garageWheelCloseup" aria-controls="garage-preview"
    :aria-label="label" :title="label"
    @pointerdown.stop @keydown.stop @click="toggle">
    <MotorsportArtIcon name="wheel" :size="18" fallback="◉" />
    <span class="wheel-detail-label" aria-hidden="true">{{ label }}</span>
  </button>
</template>

<style scoped>
#garage-wheel-detail {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  min-block-size: 44px; min-inline-size: 44px; padding: 5px 10px;
  border: 1px solid #6b8da4; border-radius: 8px 3px;
  background: #0c1a28ed; color: #e7f4ff;
  font: 750 12px/1.18 system-ui, sans-serif;
  cursor: pointer;
}
/* Keep the stage action in flow and leave space for the car name in narrow showrooms. */
@container (width < 440px) {
  #garage-wheel-detail { padding-inline: 5px; }
  .wheel-detail-label { display: none; }
}
#garage-wheel-detail[aria-pressed="true"] {
  background: #123e50; color: #e3ffff; border-color: #73e4ed;
  box-shadow: inset 0 1px #98eff870;
}
#garage-wheel-detail:focus-visible { outline: 2px solid #f1fcff; outline-offset: -4px; }
@media (hover: hover) and (pointer: fine) {
  #garage-wheel-detail:hover { border-color: #9deffe; }
}
@media (forced-colors: active) {
  #garage-wheel-detail[aria-pressed="true"] { color: HighlightText; background: Highlight; }
  #garage-wheel-detail:focus-visible { outline-color: CanvasText; }
}
</style>
