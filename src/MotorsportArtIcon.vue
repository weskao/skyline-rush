<script setup lang="ts">
import { computed, ref } from 'vue';

const props = withDefaults(defineProps<{ name: string; size?: number; fallback?: string; hideWhenUnavailable?: boolean }>(), {
  size: 24, fallback: '',
});
const source = computed(() => `${import.meta.env.BASE_URL}feature-assets/motorsport-icons/${props.name}@3x.webp`);
const loadedSource = ref('');
function loaded(event: Event) {
  if (event.currentTarget instanceof HTMLImageElement) loadedSource.value = event.currentTarget.getAttribute('src') ?? '';
}
</script>

<template>
  <span class="motorsport-art-icon" :data-art-icon="props.name" aria-hidden="true"
    :style="{ '--art-size': props.size + 'px' }" :data-hide-when-unavailable="props.hideWhenUnavailable || undefined">
    <img :key="source" :src="source" :width="props.size" :height="props.size" alt="" decoding="async"
      draggable="false" :data-loaded="loadedSource === source" @load="loaded" @error="loadedSource = ''">
    <span class="motorsport-art-fallback">{{ props.fallback }}</span>
  </span>
</template>

<style scoped>
.motorsport-art-icon { position: relative; display: inline-grid; place-items: center; flex: none; width: var(--art-size); height: var(--art-size); vertical-align: middle; pointer-events: none; line-height: 1; }
.motorsport-art-icon > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; visibility: hidden; }
/* Labelled buttons can use text alone rather than leave an empty art cell. */
.motorsport-art-icon[data-hide-when-unavailable="true"] { display: none; }
.motorsport-art-fallback { font-size: var(--art-size); line-height: 1; font-weight: 800; }
@media (forced-colors: none) {
  .motorsport-art-icon[data-hide-when-unavailable="true"]:has(> img[data-loaded="true"]) { display: inline-grid; }
  /* A loaded icon must stay hidden when its button or HUD is hidden. */
  .motorsport-art-icon > img[data-loaded="true"] { visibility: inherit; }
  .motorsport-art-icon > img[data-loaded="true"] + .motorsport-art-fallback { visibility: hidden; }
}
</style>
