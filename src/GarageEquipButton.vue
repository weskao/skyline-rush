<script setup lang="ts">
import { ref } from 'vue';

defineProps<{ tone?: 'preview' | 'purchase' | 'secondary'; compact?: boolean }>();
const button = ref<HTMLButtonElement>();
defineExpose({ focus: (options?: FocusOptions) => button.value?.focus(options) });
</script>

<template>
  <button ref="button" type="button" class="garage-skin-action" :data-action-tone="tone" :class="{ 'garage-skin-action-compact': compact }"><slot /></button>
</template>

<style scoped>
.garage-skin-action {
  --action-hue: var(--card-hue, 202);
  --action-edge: hsl(var(--action-hue) 57% 62% / .64);
  --action-face: linear-gradient(125deg, hsl(var(--action-hue) 46% 26%), hsl(var(--action-hue) 55% 16%));
  display: block; min-height: 44px; min-width: 44px; width: 100%; border-radius: 10px 4px 10px 4px;
  border: 1px solid var(--action-edge);
  background: var(--action-face);
  color: #f4fdff; font-size: 12px; font-weight: 800; letter-spacing: .04em;
  text-shadow: 0 1px 2px #0008; box-shadow: inset 0 1px #ffffff21, 0 3px 9px #0005;
  cursor: pointer; transition: filter .18s ease; -webkit-tap-highlight-color: transparent;
}
.garage-skin-action-compact {
  width: auto; max-inline-size: 100%; padding: 6px 10px; overflow-wrap: anywhere;
}
.garage-skin-action[data-action-tone="preview"] {
  --action-face: linear-gradient(128deg, hsl(var(--action-hue) 70% 34%), hsl(var(--action-hue) 48% 21%));
}
.garage-skin-action[data-action-tone="purchase"] { --action-hue: 36; }
.garage-skin-action[data-action-tone="secondary"] { --action-hue: 210; }
.garage-skin-action:disabled {
  background: linear-gradient(135deg, #223648, #142334); border-color: #456175;
  /* The disabled action is also the only status label; don't fade its text. */
  color: #b7cbd8; cursor: not-allowed; box-shadow: none; opacity: 1;
}
.garage-skin-action:focus-visible { outline: 3px solid #74ebff; outline-offset: 2px; }
.garage-skin-action:enabled:active { filter: brightness(.86); box-shadow: inset 0 2px 6px #0008; }
@media (hover: hover) and (pointer: fine) {
  .garage-skin-action:enabled:hover:not(:active) { filter: brightness(1.11); }
}
@media (prefers-reduced-motion: reduce) {
  .garage-skin-action { transition: none; }
}
@media (forced-colors: active) {
  .garage-skin-action:focus-visible { outline-color: Highlight; }
}
.garage-skin-action :deep(svg) { width: 13px; height: 13px; margin-right: 3px; vertical-align: -2px; }
</style>
