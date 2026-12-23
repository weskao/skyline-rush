<script setup lang="ts">
import CloseButton from './CloseButton.vue';
import RaceLaunchButton from './RaceLaunchButton.vue';
import { ICON_ATTRS, icons } from './icons.ts';
import MobileGuide from './MobileGuide.vue';
import CollectiblesGuide from './CollectiblesGuide.vue';
import { guideView } from './guide-view-state.ts';

const quickControls = [
  { name: 'steer', art: ['left', 'right'], keys: 'left right' },
  { name: 'brake', art: ['brake'], keys: 'brake' },
  { name: 'throttle', art: ['pedal'], keys: 'throttle' },
  { name: 'fly', art: ['fly'], keys: 'fly' },
] as const;
function touchTip(action: typeof quickControls[number]['name']): string {
  const mode = guideView.steerMode;
  const control = action === 'steer' ? mode : action === 'brake' && mode !== 'buttons' ? 'padBrake' : action;
  return `guide.quick.touch.${control}`;
}
</script>

<template>
  <dialog id="guide-screen" class="history-screen guide-screen" aria-labelledby="guide-title" aria-describedby="guide-intro">
    <header class="guide-header">
      <h2 id="guide-title" data-i18n="guide.title">Start your engines!</h2>
      <CloseButton :hidden="!guideView.firstStart" id="guide-cancel" label="Close driving guide" data-i18n-aria-label="guide.closeAria" />
      <button :hidden="guideView.firstStart" id="guide-close" class="controls-reset" data-i18n="guide.close">Got it</button>
    </header>
    <ul id="guide-quick" aria-label="Quick driving controls" data-i18n-aria-label="guide.quick.label" class="guide-quick" :hidden="guideView.selectedDevice === 'items'">
      <li v-for="control in quickControls" :key="control.name">
        <span class="guide-quick-art" aria-hidden="true"><svg v-for="art in control.art" :key="art" v-bind="ICON_ATTRS" v-html="icons[art]"></svg></span>
        <strong :data-i18n="`guide.quick.${control.name}`"></strong>
        <span v-show="guideView.selectedDevice === 'desktop'" :data-guide-quick-keys="control.keys"></span>
        <span v-show="guideView.selectedDevice === 'mobile'" :data-i18n="touchTip(control.name)"></span>
      </li>
    </ul>
    <div class="guide-start-actions">
      <button id="guide-practice" class="controls-reset tutorial-start" :data-i18n="guideView.practiceKey">{{ guideView.practiceText }}</button>
      <RaceLaunchButton id="guide-start-race" :hidden="!guideView.firstStart" />
    </div>
    <p v-show="guideView.selectedDevice !== 'items'" class="guide-roof">
      <svg v-bind="ICON_ATTRS" viewBox="0 0 28 20" v-html="icons.roof"></svg>
      <span><strong data-i18n="roof.aria">Open/close roof</strong><span v-show="guideView.selectedDevice === 'desktop'"> · <span data-keys="roof"></span></span> · <span data-i18n="roof.guide">Convertibles: use the roof button in the top bar on Home or while driving, including Practice. It is also in Settings → Driving controls.</span></span>
    </p>
    <p id="guide-intro" data-i18n="guide.intro">A quick control guide. Open it anytime from Practice on the home screen or Controls → How to play.</p>
    <div v-show="!guideView.firstStart" class="guide-manual">
      <div class="guide-devices" role="group" aria-label="Control guide" data-i18n-aria-label="guide.devices">
        <button class="controls-reset" data-guide-device="desktop" :aria-pressed="guideView.selectedDevice === 'desktop'" aria-controls="guide-desktop-panel" data-i18n="guide.desktop">Keyboard</button>
        <button class="controls-reset" data-guide-device="mobile" :aria-pressed="guideView.selectedDevice === 'mobile'" aria-controls="guide-mobile-panel" data-i18n="guide.mobile">Touch</button>
        <button class="controls-reset" data-guide-device="items" :aria-pressed="guideView.selectedDevice === 'items'" aria-controls="guide-items-panel" data-i18n="guide.items">Rings &amp; Supplies</button>
      </div>
      <section id="guide-desktop-panel" :hidden="guideView.selectedDevice !== 'desktop'" aria-label="Keyboard controls" data-i18n-aria-label="guide.desktop">
        <p data-i18n="guide.keyboardHint">Your current keys are shown below. Change them in Controls.</p>
        <dl class="guide-keys">
          <div v-for="action in ['throttle', 'brake', 'left', 'right', 'fly', 'boost', 'nitro']">
            <dt><strong :data-i18n="`keymap.${action}`">{{ action }}</strong><span :data-keys="action"></span></dt>
            <dd :data-i18n="`guide.${action}`"></dd>
          </div>
        </dl>
        <p class="guide-shortcuts"><kbd>R</kbd> <span data-i18n="guide.reset.keyboard">Return to nearby safe road and continue the race.</span></p>
        <p class="guide-shortcuts"><kbd>Esc / P</kbd> <span data-i18n="guide.pause">Pause / resume</span> · <kbd>C</kbd> <span data-i18n="guide.camera">Camera</span> · <kbd>F2</kbd> <span data-i18n="guide.auto">Auto accelerate</span></p>
      </section>
      <section id="guide-mobile-panel" :hidden="guideView.selectedDevice !== 'mobile'"><MobileGuide /></section>
      <section id="guide-items-panel" :hidden="guideView.selectedDevice !== 'items'"><CollectiblesGuide /></section>
      <p class="guide-note" data-i18n="guide.note">Illustrations only — close this guide to try the controls in a race.</p>
    </div>
  </dialog>
</template>

<style scoped>
.guide-quick { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; padding: 0; margin: 0; list-style: none; }
.guide-quick li { display: grid; grid-template-rows: auto auto 1fr; align-items: start; min-width: 0; gap: 3px; padding: 8px; border: 1px solid #42596c; border-radius: 8px; background: #101e2d; font-size: 12px; }
.guide-quick li > span:not(.guide-quick-art) { color: #b5c9dd; }
.guide-quick-art { display: flex; align-items: center; gap: 4px; color: #96e3ff; }
.guide-quick-art svg { width: 20px; height: 20px; }
.guide-quick [data-guide-quick-keys] { display: flex; flex-wrap: wrap; align-items: center; }
.guide-roof { display: flex; align-items: start; gap: 8px; margin: 10px 0; color: #c4d3e2; font-size: 12px; line-height: 1.5; }
.guide-roof svg { width: 20px; height: 20px; color: #96e3ff; flex: none; }
.guide-start-actions { display: flex; gap: 8px; margin-top: 12px; }
.guide-start-actions > button { flex: 1; margin: 0; }
.guide-start-actions .tutorial-start { width: auto; margin: 0; }
@media (max-width: 550px) {
  .guide-quick { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (orientation: landscape) and (max-height: 450px) {
  .guide-start-actions { margin-top: 8px; }
  .guide-start-actions :is(.tutorial-start, #guide-start-race) { min-height: 44px; }
  .guide-header { padding-block: 4px; }
}
</style>
