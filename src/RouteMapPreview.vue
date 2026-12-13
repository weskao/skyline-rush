<script setup lang="ts">
import './route-map-preview.css';
import CloseButton from './CloseButton.vue';
</script>
<template>
  <Teleport to="body">
    <dialog id="route-map-preview" aria-labelledby="route-preview-title">
      <header>
        <img class="route-preview-art" alt="" decoding="async" width="96" height="54" hidden @error="($event.currentTarget as HTMLImageElement).hidden = true" />
        <div class="route-preview-heading">
          <p class="route-preview-kicker"></p>
          <h2 id="route-preview-title"></h2>
          <p class="route-preview-distance" hidden></p>
        </div>
        <CloseButton class="route-preview-close" label="Close route preview" data-i18n-aria-label="route.zoomClose" />
      </header>
      <div class="track-route-map route-preview-map" aria-hidden="true"></div>
      <ul class="route-preview-key" hidden>
        <li class="route-preview-key-shortcut"><span aria-hidden="true"></span><span data-i18n="route.tokyoShortcuts"></span></li>
        <li class="route-preview-key-charge"><span aria-hidden="true"></span><span data-i18n="route.tokyoCharge"></span></li>
        <li class="route-preview-key-tower"><span aria-hidden="true"></span><span data-i18n="route.tokyoTower"></span></li>
      </ul>
    </dialog>
  </Teleport>
</template>
