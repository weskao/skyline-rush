<script setup lang="ts">
import { ref } from 'vue';
import { ICON_ATTRS } from './icons.ts';
import { MODE_ART } from './lobby-art.ts';
const props = defineProps<{ mode: keyof typeof MODE_ART; featured?: boolean }>();
const decoded = ref(false);
// Warm only the three lead cards while the gallery is closed. The lower
// grid can still wait for scrolling and always has its vector fallback.
const featured = props.featured || ['classic', 'elimination'].includes(props.mode);
const source = `${import.meta.env.BASE_URL}feature-assets/race-lobby/mode-icons/${props.mode}@3x.webp`;
</script>

<template>
  <span class="mode-glyph" aria-hidden="true" :data-decoded="decoded ? '' : undefined">
    <svg v-bind="ICON_ATTRS" v-html="MODE_ART[mode]"></svg>
    <img :src="source" alt="" width="40" height="40" :loading="featured ? 'eager' : 'lazy'" fetchpriority="low" decoding="async" @load="decoded = true" @error="decoded = false">
  </span>
</template>
