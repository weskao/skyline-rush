<!-- Adapted from Project Hub’s HudButton.vue (Wes Kao, MIT).
     License: docs/third-party/project-hub-MIT.txt. Source: https://github.com/weskao/project-hub/tree/d7014faa99b2afea27fa23596e2fd20e04a2c36c -->
<script setup lang="ts">
/** expandOnSelect: the #label slot opens sideways when the tab is selected and folds back in when it
 * is not. A host keeps labels open or shut per layout with --tab-label-idle / --tab-label-selected. */
withDefaults(defineProps<{ expandOnSelect?: boolean }>(), { expandOnSelect: false });
</script>

<template>
  <button type="button" class="garage-hud-tab" :data-expand-on-select="expandOnSelect || undefined">
    <span class="garage-hud-tab-light" aria-hidden="true" />
    <slot />
    <span v-if="$slots.label" class="garage-hud-tab-label"><span class="garage-hud-tab-label-text"><slot name="label" /></span></span>
  </button>
</template>

<style src="./garage-hud-tab.css"></style>
