<script setup lang="ts">
import { ICON_ATTRS } from './icons.ts';
</script>

<template>
  <header class="mode-gallery-heading">
    <button id="mode-gallery-back" type="button" aria-label="Back to Home" data-i18n-aria-label="mode.galleryBack"><svg v-bind="ICON_ATTRS" viewBox="0 0 24 24"><path d="m13 6-6 6 6 6M7 12h13"/></svg></button>
    <h2 data-i18n="mode.galleryTitle">Choose a game mode</h2>
    <button id="mode-gallery-done" type="button"><span data-i18n="mode.galleryDone">Done</span></button>
  </header>
</template>

<style src="./mode-gallery-workbench.css"></style>
