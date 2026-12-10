<script setup lang="ts">
import CameraStepperChevron from './CameraStepperChevron.vue';
</script>

<template>
  <nav class="showcase-camera-dock" id="showcase-camera-dock" aria-label="Showcase camera" data-i18n-aria-label="vfx.view">
    <span class="showcase-camera-heading" data-i18n="showcase.heading">CAMERA VIEW</span>
    <div class="showcase-camera-actions">
      <button type="button" id="showcase-camera-prev" aria-label="Previous camera view" data-i18n-aria-label="showcase.previous"><CameraStepperChevron previous /></button>
      <span id="showcase-camera-name" role="status" aria-live="polite"></span>
      <button type="button" id="showcase-camera-next" aria-label="Next camera view" data-i18n-aria-label="showcase.next"><CameraStepperChevron /></button>
    </div>
    <span class="showcase-camera-dots" id="showcase-camera-dots" aria-hidden="true"></span>
  </nav>
</template>

<style src="./camera-stepper.css"></style>
