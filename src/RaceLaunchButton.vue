<script setup lang="ts">
import { computed } from 'vue';
import { t } from './i18n.ts';
import RaceLaunchChevron from './RaceLaunchChevron.vue';

const props = defineProps<{ backToGame?: boolean }>();
const labelKey = computed(() => props.backToGame ? 'tutorial.done' : 'start.race');
</script>

<template>
  <button type="button" :class="backToGame ? 'controls-reset' : 'primary-button race-launch-button'" :aria-label="t(labelKey)" :data-i18n-aria-label="labelKey">
    <span :data-i18n="labelKey">{{ t(labelKey) }}</span><RaceLaunchChevron v-if="!backToGame" />
  </button>
</template>
