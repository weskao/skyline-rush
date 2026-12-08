<script setup lang="ts">
import { ref } from 'vue';

const props = defineProps<{ surface?: 'lobby' }>();
const base = import.meta.env.BASE_URL + 'feature-assets/brand/skyline-rush-';
const tall = '(min-width: 360px) and (max-width: 540px) and (min-height: 700px) and (orientation: portrait)';
const showroom = '(min-width: 1360px) and (min-height: 800px) and (min-aspect-ratio: 31/20) and (pointer: fine)';
const painted = ref(false);
</script>

<template>
  <span class="brand-wordmark" lang="en" aria-hidden="true">
    <picture class="brand-wordmark-art">
      <source :media="props.surface === 'lobby' ? showroom : tall"
        :srcset="base + 'stacked.svg'" width="239" height="70" />
      <img :src="base + 'wide.svg'" width="375" height="40" alt="" draggable="false"
        :data-painted="painted" @load="painted = true" @error="painted = false" />
    </picture>
    <span class="brand-wordmark-copy">SKYLINE <b class="brand-rush">RUSH</b></span>
  </span>
</template>

<style>
/* Keep the existing anchor and monogram; only its lettering changes.
   The two lockups keep the same button size before decode and on failure. */
.brand > .brand-wordmark,
.intro-wordmark > .brand-wordmark {
  position: relative;
  flex: 0 1 auto;
  min-inline-size: 0;
  inline-size: clamp(128px, 13vw, 192px);
  block-size: 27px;
}
.intro-wordmark > .brand-wordmark {
  inline-size: clamp(175px, 27vw, 380px);
  block-size: clamp(28px, 4.4vw, 52px);
}
.brand-wordmark-art {
  width: 100%;
  height: 100%;
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.brand-wordmark-art > img {
  display: none;
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: left center;
}
.brand-wordmark-copy {
  display: flex;
  align-items: center;
  gap: .17em;
  position: absolute;
  inset: 0;
  font: italic 800 clamp(13px, 1.6vw, 21px)/1 system-ui, sans-serif;
  letter-spacing: -.035em;
  white-space: nowrap;
}
.brand-wordmark-copy > b { font-weight: inherit; }
.intro-wordmark .brand-wordmark-copy > b { color: #ff9e5f; }
.brand-wordmark-copy > .brand-rush::after { display: none !important; }

@media (max-width: 760px) {
  .brand > .brand-wordmark { inline-size: clamp(106px, 27vw, 150px); }
}
@media (min-width: 360px) and (max-width: 540px) and (min-height: 700px) and (orientation: portrait) {
  .brand > .brand-wordmark { inline-size: clamp(107px, 28vw, 126px); block-size: 42px; }
  .brand > .brand-wordmark .brand-wordmark-copy { display: grid; align-content: center; gap: 0; }
}
@media (min-width: 1360px) and (min-height: 800px) and (min-aspect-ratio: 31/20) and (pointer: fine) {
  .intro-wordmark > .brand-wordmark { inline-size: clamp(128px, 10vw, 158px); block-size: 45px; }
  .intro-wordmark > .brand-wordmark .brand-wordmark-copy { display: grid; align-content: center; gap: 0; }
}
@media (forced-colors: none) {
  .brand-wordmark-art > img[data-painted="true"] { display: block; }
  .brand-wordmark:has(img[data-painted="true"]) .brand-wordmark-copy { visibility: hidden; }
}
@media (forced-colors: active) {
  :is(.brand, .intro-wordmark) .brand-wordmark-copy,
  :is(.brand, .intro-wordmark) .brand-wordmark-copy > b { color: LinkText; }
}
</style>
