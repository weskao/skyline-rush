<script setup lang="ts">
import { onUnmounted, ref } from 'vue';
import { getLocale, onLocaleChange, t } from './i18n.ts';
const locale = ref(getLocale());
onUnmounted(onLocaleChange(value => { locale.value = value; }));
// Reading locale.value makes each label re-render on a language switch.
const tr = (key: string): string => t(key, undefined, locale.value);
import MotorsportArtIcon from './MotorsportArtIcon.vue';
import './dialog-interior.css';
import CloseButton from './CloseButton.vue';
import ToolbarArtwork from './ToolbarArtwork.vue';
import HudSourceArtwork from './HudSourceArtwork.vue';
import { panelsView } from './control-panels-view-state.ts';
import { audioView } from './audio-view-state.ts';
const languageFallback = '◎';
const sections = [
  ['driving', 'settings.driving', '↔'], ['display', 'settings.display', '▣'],
  ['audio', 'audio.head', '♫'], ['language', 'settings.language', languageFallback],
] as const;
const AUDIO_CHANNELS = [{ kind: 'music', label: 'Music' }, { kind: 'sfx', label: 'Sound effects' }] as const;
</script>
<template>
  <div class="settings">
    <button class="icon-button" id="settings-button" type="button" :aria-label="tr('settings.game')"
      :aria-expanded="panelsView.settingsOpen" aria-haspopup="dialog" aria-controls="settings-panel" :title="tr('settings.game')">
      <ToolbarArtwork name="settings" />
    </button>
    <dialog id="settings-panel" aria-labelledby="settings-title" class="motorsport-interior">
      <header class="settings-heading">
        <h2 id="settings-title">{{ tr('settings.game') }}</h2>
        <CloseButton id="settings-close" :label="tr('settings.close')" />
      </header>
      <div class="settings-layout">
        <nav class="settings-sections dialog-section-nav" data-scroll-cue :aria-label="tr('settings.game')">
          <button v-for="[id, label, fallback] in sections" :key="id" type="button" :data-settings-section="id"
            :id="id === 'driving' ? 'controls-button' : undefined" :aria-pressed="panelsView.section === id"
            :aria-controls="'settings-' + id">
            <MotorsportArtIcon :name="id" :size="24" :fallback="fallback" />
            <span class="settings-tab-label">{{ tr(label) }}</span>
          </button>
        </nav>
        <div class="settings-content" data-scroll-cue>
          <section v-for="[id, label] in sections" :id="'settings-' + id" :key="id"
            :aria-labelledby="'settings-label-' + id" :hidden="panelsView.section !== id">
            <header class="settings-section-head">
              <div class="dialog-section-intro">
                <h3 :id="'settings-label-' + id">{{ tr(label) }}</h3>
                <p :id="'settings-help-' + id">{{ tr('settings.' + id + '.intro') }}</p>
              </div>
              <button v-if="id === 'audio'" type="button" class="mute-all" id="mute-all" aria-keyshortcuts="M">
                <span>{{ audioView.muteAllText }}</span><kbd aria-hidden="true">M</kbd>
              </button>
            </header>
            <template v-if="id === 'driving'">
              <slot name="driving" />
            </template>
            <template v-else-if="id === 'display'">
              <slot name="display" /><HudSourceArtwork />
              <label class="setting race-prelude-setting">
                <span>{{ tr('cinematic.skipAlways') }}</span>
                <input id="always-skip-race-prelude" type="checkbox" />
              </label>
              <button type="button" id="replay-cinematic-opening" class="setting"
                aria-describedby="opening-replay-status">{{ tr('cinematic.replay') }}</button>
              <small id="opening-replay-status" role="status"></small>
            </template>
            <template v-else-if="id === 'audio'">
              <div class="audio-channel dialog-interior-card" v-for="{ kind, label: channelLabel } in AUDIO_CHANNELS" :key="kind">
                <button class="setting" role="switch" :data-audio="kind" :aria-checked="audioView[kind].enabled">
                  <MotorsportArtIcon name="audio" :size="24" :fallback="kind === 'music' ? '♫' : '♪'" />
                  <span :data-i18n="'audio.' + kind">{{ channelLabel }}</span><b aria-hidden="true">{{ audioView[kind].displayText }}</b>
                </button>
                <input type="range" min="0" max="100" step="5" :value="audioView[kind].level" :aria-valuetext="audioView[kind].valueText"
                  :style="{ '--fill': audioView[kind].level + '%' }" :aria-label="channelLabel + ' volume'" :data-i18n-aria-label="'audio.' + kind + 'Volume'">
              </div>
            </template>
            <div v-else class="settings-language-choice dialog-interior-card">
              <MotorsportArtIcon name="language" :fallback="languageFallback" />
              <slot name="language" />
            </div>
          </section>
        </div>
        <form class="settings-footer" method="dialog">
          <button class="settings-done" type="submit"><span aria-hidden="true">✓</span>{{ tr('settings.done') }}</button>
        </form>
      </div>
    </dialog>
  </div>
</template>

<style src="./settings-panel.css"></style>
<style scoped>
#opening-replay-status { display: block; color: var(--dialog-copy, #c3d1df); }
#opening-replay-status:not(:empty) { padding: 0.25rem 0.5rem; }
</style>
