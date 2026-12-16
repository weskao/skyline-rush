<script setup lang="ts">
// Inspect's View options: on a wide stage the slot's switches stay inline (display: contents);
// on a narrow Inspect stage they fold behind one button (see garage-preview-controls.css).
import { onUnmounted, ref, watch } from 'vue';
import CollectibleIcon from './CollectibleIcon.vue';

const props = defineProps<{ label: string; inspect: boolean }>();
const viewOptionsOpen = ref(false);
const root = ref<HTMLElement>();
watch(() => props.inspect, inspect => { if (!inspect) viewOptionsOpen.value = false; });
// A press on the stage or the catalog puts the panel away; the pose and camera rows keep it,
// so a driver can flip the lights, step the angle and compare without reopening it.
const closeOutside = (event: PointerEvent) => {
  const target = event.target as Element | null;
  if (target && !target.closest?.('.garage-mode-controls, .garage-camera-controls')) viewOptionsOpen.value = false;
};
watch(viewOptionsOpen, open => open
  ? document.addEventListener('pointerdown', closeOutside, true)
  : document.removeEventListener('pointerdown', closeOutside, true));
onUnmounted(() => document.removeEventListener('pointerdown', closeOutside, true));
</script>

<template>
  <button v-show="inspect" id="garage-view-options-toggle" type="button" class="garage-view-options-toggle"
    :aria-label="label" :aria-expanded="viewOptionsOpen" aria-controls="garage-view-options" @click="viewOptionsOpen = !viewOptionsOpen">
    <CollectibleIcon name="tools" /><span>{{ label }}</span>
  </button>
  <div id="garage-view-options" ref="root" class="garage-view-options" role="group" :aria-label="label"
    :data-open="viewOptionsOpen" @keydown.esc="viewOptionsOpen = false">
    <slot />
  </div>
</template>
