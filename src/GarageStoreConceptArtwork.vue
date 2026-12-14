<script setup lang="ts">
import GarageArtworkImage from './GarageArtworkImage.vue';
import { WAVE3_DEMO_STORE_ART } from './wave3-demo-catalog.ts';
const props = defineProps<{ locale: string }>();
const tr = (en: string, zh: string) => props.locale === 'zh-TW' ? zh : en;
const storeArt = (id: string) =>
  `${import.meta.env.BASE_URL}feature-assets/garage-store-readiness/raster/${id}@3x.webp`;
</script>
<template>
  <div class="demo-concept-art" data-scroll-cue :aria-label="tr('Existing Store source illustrations', '現有商店素材圖示')">
    <div v-for="icon in WAVE3_DEMO_STORE_ART" :key="icon" class="demo-concept-icon"
      :title="tr('Store concept art only', '僅供商店素材展示')">
      <GarageArtworkImage :src="storeArt(icon)"
        :size="72" :alt="tr('Store concept illustration', '商店概念圖示')"
        :fallback-text="tr('Store art', '商店圖示')" />
    </div>
  </div>
</template>
<style scoped>
.demo-concept-art { display: flex; gap: 8px; overflow-x: auto; padding: 10px 0; margin: 10px 0;
  scrollbar-width: thin; }
.demo-concept-icon { box-sizing: border-box; display: grid; place-items: center; flex: 0 0 88px;
  width: 88px; height: 88px; padding: 8px; border: 1px solid #395e82; border-radius: 12px; background: #102841; }
</style>
