<script setup lang="ts">
import { ICON_ATTRS } from './icons.ts';
import { t } from './i18n.ts';
import { raceRoofAvailable, solarRoofOpen } from './solar-hardtop.ts';

defineProps<{ locale: string }>();
</script>

<template>
  <button v-if="raceRoofAvailable" type="button" class="icon-button" id="race-roof" :aria-pressed="solarRoofOpen"
    :aria-label="t('roof.aria', undefined, locale)" :title="t(solarRoofOpen ? 'roof.close' : 'roof.open', undefined, locale)"
    @click="solarRoofOpen = !solarRoofOpen">
    <svg v-bind="ICON_ATTRS" viewBox="0 0 28 20">
      <path d="M2 15h24M3 12l5-1 4-5m5 5h8M12 3h6q6 0 6 5m-3-2 3 2 2-3" />
    </svg>
  </button>
</template>

<style scoped>
#race-roof { min-width: 44px; min-height: 44px; }
</style>
