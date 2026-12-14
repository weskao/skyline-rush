<script setup lang="ts">
import MotorsportArtIcon from './MotorsportArtIcon.vue';

withDefaults(defineProps<{ label: string; kind?: 'close' | 'back' | 'adaptive'; glyph?: 'finish' | 'menu' }>(), {
  kind: 'close',
});
</script>

<template>
  <button type="button" class="panel-nav-button" :class="[`panel-nav-button--${kind}`, { 'panel-nav-button--labelled': $slots.text }]" :aria-label="label">
    <slot>
      <svg v-if="glyph" class="panel-nav-button__back panel-nav-button__glyph" :data-panel-glyph="glyph"
        width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
        <path :d="glyph === 'finish' ? 'm6 12 4 4 8-8' : 'M5 7h14M5 12h14M5 17h14'" />
      </svg>
      <MotorsportArtIcon v-else-if="kind !== 'close'" class="panel-nav-button__back" name="back" fallback="←" />
      <MotorsportArtIcon v-if="kind !== 'back'" class="panel-nav-button__close" name="close" fallback="×" />
    </slot>
    <slot name="text" />
  </button>
</template>

<style>
.panel-nav-button, .photo-actions .panel-nav-button {
  --panel-nav-back-shape: 8px 3px 8px 3px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  gap: 6px;
  inline-size: 44px;
  min-inline-size: 44px;
  block-size: 44px;
  min-block-size: 44px;
  box-sizing: border-box;
  padding: 0;
  border: 1px solid #69899d;
  border-radius: var(--panel-nav-shape, 50%);
  background: linear-gradient(145deg, #2b4659, #172b3a 52%, #122334);
  box-shadow: inset 0 1px #c9ecf640, inset 0 -2px #07121a94;
  color: #f4f8fb;
  cursor: pointer;
  font: 750 13px/1.2 system-ui, sans-serif;
}
.panel-nav-button[hidden] { display: none; }
.panel-nav-button--back { --panel-nav-shape: var(--panel-nav-back-shape); }
.panel-nav-button__glyph { flex: none; color: #a5e7f7; }
.panel-nav-button--adaptive > .panel-nav-button__back { display: none; }
.panel-nav-button--labelled { inline-size: auto; padding-inline: 10px; }
.panel-nav-button:focus-visible { outline: 2px solid #a1edff; outline-offset: -3px; }
.panel-nav-button:disabled { cursor: default; opacity: .62; }
@media (prefers-reduced-motion: no-preference) {
  body:not(.vfx-comfort) .panel-nav-button { transition: border-color var(--dur-fast, .15s), box-shadow var(--dur-fast, .15s); }
}
@media (hover: hover) and (pointer: fine) {
  .panel-nav-button:hover:not(:disabled, :active, [aria-disabled="true"], [inert], [inert] *) {
    border-color: #a8e1f1;
    background: linear-gradient(145deg, #3b6175, #223e50 52%, #142b3b);
  }
}
.panel-nav-button:active:not(:disabled, [aria-disabled="true"], [inert], [inert] *) {
  box-shadow: inset 0 2px 5px #030c18bd;
}
@media (forced-colors: active) {
  .panel-nav-button { border-color: ButtonText; background: ButtonFace; color: ButtonText; box-shadow: none; }
  .panel-nav-button:focus-visible { outline-color: Highlight; }
  .panel-nav-button__glyph { color: ButtonText; }
}
</style>
