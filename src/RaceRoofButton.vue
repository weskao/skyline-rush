<script setup lang="ts">
import { icons, ICON_ATTRS } from './icons.ts';
import { t } from './i18n.ts';
import { raceRoofAvailable, solarRoofOpen, toggleRaceRoof } from './solar-hardtop.ts';

defineProps<{ locale: string; settings?: boolean }>();
</script>

<template>
  <button v-if="raceRoofAvailable" type="button" :class="settings ? 'controls-reset roof-setting' : 'icon-button'"
    :id="settings ? 'settings-roof' : 'race-roof'" :aria-pressed="solarRoofOpen"
    :aria-label="t('roof.aria', undefined, locale)" :title="t(solarRoofOpen ? 'roof.close' : 'roof.open', undefined, locale)"
    @click="toggleRaceRoof">
    <svg v-bind="ICON_ATTRS" viewBox="0 0 28 20" v-html="icons.roof"></svg>
    <template v-if="settings">
      <span>{{ t('roof.aria', undefined, locale) }}</span>
      <strong aria-hidden="true">{{ t(solarRoofOpen ? 'roof.opened' : 'roof.closed', undefined, locale) }}</strong>
    </template>
  </button>
</template>

<style scoped>
#race-roof { min-width: 44px; min-height: 44px; }
:global(body[data-phase="paused"] #race-roof) { display: none; }
.roof-setting { display: inline-flex; align-items: center; gap: 8px; padding-inline: 12px; text-align: start; }
.roof-setting svg { width: 22px; flex: none; }
.roof-setting strong { margin-inline-start: auto; }
</style>
