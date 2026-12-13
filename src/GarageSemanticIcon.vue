<script setup lang="ts">
import { computed } from 'vue';
import { garageIconPath } from './garage-icon-map.ts';
import type { GarageIcon } from './garage-icon-map.ts';

// Shares CollectibleIcon's 24px cell and its selected/disabled/press filters.
const props = withDefaults(defineProps<{ icon: GarageIcon; size?: number }>(), { size: 24 });
const src = computed(() => `${import.meta.env.BASE_URL}${garageIconPath(props.icon)}`);
</script>

<template>
  <img class="collectible-icon garage-semantic-icon" :data-garage-icon="`${icon.set}:${icon.name}`" :src="src"
    :width="size" :height="size" loading="lazy" decoding="async" alt="" aria-hidden="true" draggable="false">
</template>
