<script setup lang="ts">
import { ref } from 'vue';
import { ICON_ATTRS, icons } from './icons.ts';

const props = defineProps<{ name: 'airflow' | 'settings' }>();
const size = props.name === 'airflow' ? 18 : 22;
const src = `${import.meta.env.BASE_URL}feature-assets/race-lobby/toolbar-${props.name}@3x.webp`;
const loaded = ref(false);
</script>

<template>
  <img class="toolbar-artwork" :class="{ 'has-art': loaded }" :src="src" :width="size" :height="size"
    alt="" draggable="false" @load="loaded = true" @error="loaded = false">
  <svg class="toolbar-artwork toolbar-artwork-fallback" v-bind="ICON_ATTRS"
    :style="{ width: size + 'px', height: size + 'px' }" v-html="icons[name]"></svg>
</template>

<style scoped>
.toolbar-artwork { flex: none; pointer-events: none; }
img.toolbar-artwork { display: none; object-fit: contain; }
@media (forced-colors: none) {
  img.toolbar-artwork.has-art { display: block; }
  img.toolbar-artwork.has-art + .toolbar-artwork-fallback { display: none; }
}
</style>
