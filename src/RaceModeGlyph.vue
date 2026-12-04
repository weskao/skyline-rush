<script setup lang="ts">
import { ref } from 'vue';
import { ICON_ATTRS } from './icons.ts';
import { MODE_ART } from './lobby-art.ts';
const props = defineProps<{ mode: keyof typeof MODE_ART }>();
const decoded = ref(false);
const source = `${import.meta.env.BASE_URL}feature-assets/race-lobby/mode-icons/${props.mode}@3x.webp`;
</script>

<template>
  <span class="mode-glyph" aria-hidden="true" :data-decoded="decoded ? '' : undefined">
    <svg v-bind="ICON_ATTRS" v-html="MODE_ART[mode]"></svg>
    <img :src="source" alt="" width="40" height="40" loading="lazy" decoding="async" @load="decoded = true" @error="decoded = false">
  </span>
</template>
