<script setup lang="ts">
import MotorsportArtIcon from './MotorsportArtIcon.vue';
import PanelNavButton from './PanelNavButton.vue';
</script>

<template>
  <header class="mode-gallery-heading">
    <PanelNavButton id="mode-gallery-back" kind="back" label="Back to Home" data-i18n-aria-label="mode.galleryBack" />
    <div class="mode-gallery-title-group">
      <span class="mode-gallery-kicker" aria-hidden="true" data-i18n="mode.heading">GAME MODE</span>
      <h2 id="mode-gallery-title" data-i18n="mode.galleryTitle">Choose a game mode</h2>
    </div>
    <button id="mode-gallery-done" class="race-gallery-primary" type="button"><MotorsportArtIcon class="mode-done-art" name="done" fallback="✓" /><span data-i18n="mode.galleryDone">Done</span></button>
  </header>
</template>

<style src="./mode-gallery-workbench.css"></style>

<style scoped>
#mode-gallery-done { display: inline-flex; align-items: center; justify-content: center; gap: 4px; }
@media (max-width: 340px) {
  #mode-gallery-done .mode-done-art { display: none; }
}
</style>
