<script setup lang="ts">
import PanelNavButton from './PanelNavButton.vue';

// A panel may supply decorative artwork, but always renders one named native button.
defineProps<{ label: string; adaptive?: boolean }>();
</script>

<template>
  <PanelNavButton class="close-button" :label="label" :kind="adaptive ? 'adaptive' : 'close'">
    <template v-if="$slots.default" #default><slot /></template>
  </PanelNavButton>
</template>
