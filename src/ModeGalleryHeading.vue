<script setup lang="ts">
import MotorsportArtIcon from './MotorsportArtIcon.vue';
</script>

<template>
  <header class="mode-gallery-heading">
    <button id="mode-gallery-back" type="button" aria-label="Back to Home" data-i18n-aria-label="mode.galleryBack"><MotorsportArtIcon name="back" fallback="‹" /></button>
    <h2 data-i18n="mode.galleryTitle">Choose a game mode</h2>
    <button id="mode-gallery-done" type="button"><MotorsportArtIcon class="mode-done-art" name="done" fallback="✓" /><span data-i18n="mode.galleryDone">Done</span></button>
  </header>
</template>

<style src="./mode-gallery-workbench.css"></style>

<style scoped>
#mode-gallery-done { display: inline-flex; align-items: center; justify-content: center; gap: 4px; }
@media (max-width: 359px), (max-height: 380px) {
  #mode-gallery-done .mode-done-art { display: none; }
}
</style>
