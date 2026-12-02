<script setup lang="ts">
import CloseButton from './CloseButton.vue';
</script>
<template>
  <Teleport to="body">
    <dialog id="route-map-preview" aria-labelledby="route-preview-title">
      <header>
        <h2 id="route-preview-title"></h2>
        <CloseButton class="route-preview-close" label="Close route preview" data-i18n-aria-label="route.zoomClose" />
      </header>
      <div class="track-route-map route-preview-map" aria-hidden="true"></div>
    </dialog>
  </Teleport>
</template>
