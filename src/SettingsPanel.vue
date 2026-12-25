<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { installOffer, type InstallMode } from './pwa-install.ts';
import { INSTALL_COPY } from './pwa-install-copy.ts';
import { getLocale, onLocaleChange, t } from './i18n.ts';
const locale = ref(getLocale());
onUnmounted(onLocaleChange(value => { locale.value = value; }));
// Reading locale.value makes each label re-render on a language switch.
const tr = (key: string): string => t(key, undefined, locale.value);
import MotorsportArtIcon from './MotorsportArtIcon.vue';
import './dialog-interior.css';
import CloseButton from './CloseButton.vue';
import ToolbarArtwork from './ToolbarArtwork.vue';
import { panelsView } from './control-panels-view-state.ts';
import { audioView } from './audio-view-state.ts';
const languageFallback = '◎';
const installMode = ref<InstallMode | null>(null);
const installHint = ref(false);
let lobbyEntered = false;
let stopInstall: (() => void) | undefined;
function refreshInstall() {
  const offer = installOffer();
  installMode.value = offer.mode();
  installHint.value = lobbyEntered && offer.canOffer();
}
function onLobbyEntered() {
  lobbyEntered = true;
  refreshInstall();
}
onMounted(() => {
  refreshInstall();
  stopInstall = installOffer().subscribe(refreshInstall);
  window.addEventListener('skyline-install-lobby-entered', onLobbyEntered);
});
onUnmounted(() => {
  stopInstall?.();
  window.removeEventListener('skyline-install-lobby-entered', onLobbyEntered);
});
function requestInstall() {
  if (document.body.dataset.phase !== 'ready' || !installMode.value) return;
  window.dispatchEvent(new Event('skyline-install-request'));
}
const sections = [
  ['driving', 'settings.driving', '↔'], ['display', 'settings.display', '▣'],
  ['audio', 'audio.head', '♫'], ['language', 'settings.language', languageFallback],
] as const;
const AUDIO_CHANNELS = [{ kind: 'music', label: 'Music' }, { kind: 'sfx', label: 'Sound effects' }] as const;
</script>
<template>
  <div class="settings">
    <button class="icon-button" id="settings-button" type="button" :aria-label="tr('settings.game')"
      :aria-expanded="panelsView.settingsOpen" aria-haspopup="dialog" aria-controls="settings-panel"
      :aria-description="installHint ? tr('settings.display') + ' · ' + INSTALL_COPY[locale].manual : undefined"
      :title="installHint ? tr('settings.game') + ' · ' + tr('settings.display') + ' · ' + INSTALL_COPY[locale].manual : tr('settings.game')">
      <ToolbarArtwork name="settings" />
      <span v-if="installHint" data-install-hint aria-hidden="true">↓</span>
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
            :aria-controls="'settings-' + id"
            :aria-description="id === 'display' && installHint ? INSTALL_COPY[locale].manual : undefined">
            <MotorsportArtIcon :name="id" :size="24" :fallback="fallback" />
            <span class="settings-tab-label">{{ tr(label) }}</span>
            <span v-if="id === 'display' && installHint" data-install-hint aria-hidden="true">↓</span>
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
              <slot name="display" />
              <button type="button" id="replay-cinematic-opening" class="setting"
                aria-describedby="opening-replay-status">{{ tr('cinematic.replay') }}</button>
              <small id="opening-replay-status" role="status"></small>
              <button v-if="installMode" type="button" id="install-settings-button" class="setting" @click="requestInstall">
                <MotorsportArtIcon name="download" :size="24" fallback="↓" />
                <span>{{ INSTALL_COPY[locale].manual }}</span>
              </button>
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
/* An eligible Home install hint occupies the existing control face, never a
   separate hit target, dialog, flex/grid slot or automatic focus handoff. */
[data-settings-section="display"] { position: relative; }
[data-install-hint] { position: absolute; inset-block-start: 3px; inset-inline-end: 3px; z-index: 1; width: 13px; height: 13px; display: grid; place-items: center; border-radius: 50%; background: #ffc38a; color: #201610; font: 800 11px/1 sans-serif; pointer-events: none; }
:global(body:not([data-phase="ready"]) [data-install-hint]),
:global(body:has(dialog[open], #lobby-mode-options:not([hidden])) #settings-button [data-install-hint]) { display: none; }
@media (forced-colors: active) { [data-install-hint] { border: 1px solid ButtonText; background: ButtonFace; color: ButtonText; } }

#install-settings-button { min-height: 44px; display: flex; align-items: center; gap: 10px; text-align: start; white-space: normal; }
:global(body:not([data-phase="ready"]) #install-settings-button) { display: none; }
#opening-replay-status { display: block; color: var(--dialog-copy, #c3d1df); }
#opening-replay-status:not(:empty) { padding: 0.25rem 0.5rem; }
</style>
