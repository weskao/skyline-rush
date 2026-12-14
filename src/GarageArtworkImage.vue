<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { garageAnimationStarts } from './garage-animation-start-queue.ts';

const props = withDefaults(defineProps<{
  src: string; alt: string; size: number; height?: number; imageId?: string; fallbackSrc?: string;
  animatedSrc?: string; fallbackText?: string; fallbackClass?: string; loading?: 'lazy' | 'eager';
}>(), { fallbackSrc: '', animatedSrc: '', fallbackText: '', fallbackClass: '', loading: 'lazy' });

const usingFallback = ref(false);
const failed = ref(false);
const animationFailed = ref(false);
const visible = ref(false);
// Set by the shared start queue once the card has stayed visible, so a tab cycle or a fast scroll does not
// swap every card to its GIF in the same frame.
const animationReady = ref(false);
const reducedMotion = ref(false);
const vfxAllowed = ref(true);
const image = ref<HTMLImageElement | null>(null);
const displaySrc = computed(() => {
  if (usingFallback.value) return props.fallbackSrc;
  if (props.animatedSrc && animationReady.value && !reducedMotion.value && vfxAllowed.value && !animationFailed.value) {
    return props.animatedSrc;
  }
  return props.src;
});
watch(() => [props.src, props.animatedSrc, props.fallbackSrc], () => {
  usingFallback.value = false; failed.value = false; animationFailed.value = false;
});

function onError(): void {
  if (props.animatedSrc && displaySrc.value === props.animatedSrc) {
    // Failure of animation must restore the untouched original WebP/SVG.
    animationFailed.value = true;
  } else if (props.fallbackSrc && !usingFallback.value) {
    usingFallback.value = true;
  } else {
    failed.value = true;
  }
}

// Observe only settings attributes, not body classes which may change every racing frame.
const syncVfx = (): void => {
  vfxAllowed.value = document.body.dataset.vfxEnabled !== 'false' &&
    document.body.dataset.vfxQuality !== 'low' && document.body.dataset.vfxComfort !== 'true';
};
const onMotionChange = (event: MediaQueryListEvent): void => { reducedMotion.value = event.matches; };
watch([() => !!props.animatedSrc, image], ([animated, target], _, onCleanup) => {
  if (!animated || !target) return;
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  reducedMotion.value = media.matches;
  media.addEventListener('change', onMotionChange);
  syncVfx();
  const vfxObserver = new MutationObserver(syncVfx);
  vfxObserver.observe(document.body, { attributes: true,
    attributeFilter: ['data-vfx-enabled', 'data-vfx-quality', 'data-vfx-comfort'] });
  let observer: IntersectionObserver | undefined;
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(([entry]) => { visible.value = entry.isIntersecting; },
      { rootMargin: '96px' });
    observer.observe(target);
  } else {
    visible.value = true;
  }
  onCleanup(() => {
    observer?.disconnect();
    withdrawAnimation();
    vfxObserver.disconnect();
    media.removeEventListener('change', onMotionChange);
    visible.value = false;
  });
}, { flush: 'post' });
// Visibility asks the queue for a turn; leaving the screen withdraws the request and stops the GIF.
let withdrawStart: (() => void) | undefined;
function withdrawAnimation(): void {
  withdrawStart?.();
  withdrawStart = undefined;
  animationReady.value = false;
}
watch(visible, isVisible => {
  withdrawAnimation();
  if (isVisible) withdrawStart = garageAnimationStarts.request(() => { animationReady.value = true; });
});
</script>
<template>
  <img v-if="!failed" ref="image" class="artwork-img" :src="displaySrc"
    :data-static-src="src" :data-animated-src="animatedSrc || undefined"
    :data-animation-active="String(!!animatedSrc && displaySrc === animatedSrc)"
    :width="size" :height="height ?? size" :data-image="imageId"
    :style="{ width: size + 'px', height: (height ?? size) + 'px' }"
    :alt="alt" :loading="loading" decoding="async" @error="onError" />
  <span v-else class="artwork-fallback" :class="fallbackClass" role="img"
    :aria-label="fallbackText || alt">{{ fallbackText || alt }}</span>
</template>
<style scoped>
.artwork-img { display: block; width: auto; height: auto; max-width: 100%;
  max-height: 100%; object-fit: contain; flex-shrink: 0; }
.artwork-fallback { display: grid; place-items: center; font-size: 11px;
  overflow-wrap: anywhere; text-align: center; color: #dcefff; }
</style>
