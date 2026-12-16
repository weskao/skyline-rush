<script setup lang="ts">
import { inject } from 'vue';
import MotorsportArtIcon from './MotorsportArtIcon.vue';
import { garageWheelCloseup } from './garage-wheel-closeup.ts';

defineProps<{ locale: string }>();
const cue = inject<(name: string) => void>('game-audio-cue', () => {});
function toggle() {
  garageWheelCloseup.value = !garageWheelCloseup.value;
  cue('ui');
}
</script>

<template>
  <button id="garage-wheel-closeup" type="button" :aria-pressed="garageWheelCloseup"
    @pointerdown.stop @keydown.stop @click="toggle">
    <MotorsportArtIcon name="wheel" :size="18" fallback="◉" />
    {{ locale === 'zh-TW' ? '輪框近拍' : 'Wheel close-up' }}
  </button>
</template>

<style scoped>
#garage-wheel-closeup {
  position: absolute; z-index: 2; inset: 6px 6px auto auto;
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  min-block-size: 44px; padding: 5px 10px;
  border: 1px solid #6b8da4; border-radius: 8px 3px;
  background: #0c1a28ed; color: #e7f4ff;
  font: 750 12px/1.18 system-ui, sans-serif;
  cursor: pointer;
}
#garage-wheel-closeup[aria-pressed="true"] {
  background: #123e50; color: #e3ffff; border-color: #73e4ed;
  box-shadow: inset 0 1px #98eff870;
}
#garage-wheel-closeup:focus-visible { outline: 2px solid #f1fcff; outline-offset: -4px; }
@media (hover: hover) and (pointer: fine) {
  #garage-wheel-closeup:hover { border-color: #9deffe; }
}
@media (forced-colors: active) {
  #garage-wheel-closeup[aria-pressed="true"] { color: HighlightText; background: Highlight; }
  #garage-wheel-closeup:focus-visible { outline-color: CanvasText; }
}
</style>
