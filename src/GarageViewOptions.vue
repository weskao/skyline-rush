<script setup lang="ts">
// Home keeps the secondary controls inline. Studio puts them in an in-flow disclosure.
import { onUnmounted, ref, watch } from 'vue';

const props = defineProps<{ label: string; inspect: boolean }>();
const viewOptionsOpen = ref(false);
const toggle = ref<HTMLButtonElement>();
function closeWithFocus(event: KeyboardEvent) {
  if (!props.inspect || !viewOptionsOpen.value) return;
  event.preventDefault();
  event.stopPropagation();
  viewOptionsOpen.value = false;
  toggle.value?.focus({ preventScroll: true });
}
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
  <button v-show="inspect" id="garage-view-options-toggle" ref="toggle" type="button" class="garage-view-options-toggle"
    :aria-label="label" :aria-expanded="viewOptionsOpen" aria-controls="garage-view-options" @click="viewOptionsOpen = !viewOptionsOpen" @keydown.esc="closeWithFocus">
    <svg aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" stroke-width="2" stroke-linecap="round">
      <path d="M4 6h6m4 0h6M4 12h2m4 0h10M4 18h10m4 0h2M12 4v4M8 10v4m8 2v4" />
    </svg>
    <span class="garage-view-options-label">{{ label }}</span>
  </button>
  <div id="garage-view-options" v-show="!inspect || viewOptionsOpen" class="garage-view-options" role="group" :aria-label="label"
    :data-open="viewOptionsOpen" @keydown.esc="closeWithFocus">
    <p v-if="inspect" class="garage-view-options-title" aria-hidden="true">{{ label }}</p>
    <slot />
  </div>
</template>
