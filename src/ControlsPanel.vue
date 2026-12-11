<script setup lang="ts">
import { icons, ICON_ATTRS } from './icons.ts';
import MotorsportArtIcon from './MotorsportArtIcon.vue';
import { panelsView } from './control-panels-view-state.ts';
const STEERING_CHOICES = {
  mode: ['Steering method', [['buttons', 'Buttons'], ['slide', 'Slide'], ['tilt', 'Tilt']]],
  hand: ['Steering hand', [['left', 'Left'], ['right', 'Right']]],
  fullLock: ['Slide sensitivity', [[40, 'High'], [60, 'Medium'], [80, 'Low']]],
};
const TOUCH_CHOICES = {
  size: ['Touch button size',[['S', 'Small'], ['M', 'Medium'], ['L', 'Large']]],
  flyMode: ['FLY button', [['hold', 'Hold'], ['toggle', 'Toggle']]],
};
</script>
<template>
        <div class="controls-panel" data-scroll-cue id="controls-panel" role="group" aria-label="Driving controls" data-i18n-aria-label="controls.title">
          <section class="controls-section settings-driving-quick" aria-labelledby="settings-driving-quick">
            <h4 id="settings-driving-quick" data-i18n="settings.assists">Driving assists</h4>
            <div class="settings-action-row">
              <slot name="assist" />
              <label class="ghost-setting"><input id="ghost-enabled" type="checkbox" aria-describedby="ghost-status"><span data-i18n="controls.ghost">Show best-run ghost</span></label>
            </div>
            <p id="ghost-status" class="controls-note">No best-run replay recorded yet.</p>
          </section>
          <section class="controls-section" role="group" aria-labelledby="controls-touch-title">
            <h4 id="controls-touch-title" data-i18n="controls.section.touch"></h4>
            <button type="button" class="controls-reset" id="layout-edit"><MotorsportArtIcon name="touch-layout" :size="24" hide-when-unavailable /><span data-i18n="layout.edit">Edit touch layout</span></button>
            <fieldset v-for="([legend, options], key) in TOUCH_CHOICES" class="controls-field"><legend :data-i18n="`controls.${key}`">{{ legend }}</legend><label v-for="[value, label] in options" class="controls-choice"><input type="radio" :name="`controls-${key}`" :data-controls="key" :value="value"><span :data-i18n="`controls.${key}.${value}`">{{ label }}</span></label></fieldset>
            <label class="controls-field controls-range"><span data-i18n="controls.opacity">Touch button opacity</span> <output for="controls-opacity"></output><input id="controls-opacity" aria-label="Touch button opacity" data-i18n-aria-label="controls.opacity" type="range" data-controls="opacity" min="0.4" max="1" step="0.05"></label>
            <div class="controls-preview" aria-hidden="true"><span class="controls-preview-label" data-i18n="controls.preview">Preview</span><span class="controls-preview-keys"><i class="touch-nitro"><svg v-bind="ICON_ATTRS" v-html="icons.nitro"></svg></i><i class="touch-fly"><svg v-bind="ICON_ATTRS" v-html="icons.fly"></svg></i><i class="touch-boost"><svg v-bind="ICON_ATTRS" v-html="icons.boost"></svg></i><i class="touch-gas"><svg v-bind="ICON_ATTRS" v-html="icons.pedal"></svg></i></span></div>
            <p class="controls-note" data-i18n="controls.vehicleResetTouch">In a race, tap Reset vehicle beside Pause to return to nearby safe road. The race clock keeps running.</p>
            <button class="controls-reset" id="layout-reset" data-i18n="layout.resetCurrent">Reset this orientation</button>
          </section>
          <section class="controls-section" role="group" aria-labelledby="controls-steering-title">
            <h4 id="controls-steering-title" data-i18n="controls.mode"></h4>
            <fieldset v-for="([legend, options], key) in STEERING_CHOICES" class="controls-field"><legend :data-i18n="`controls.${key === 'mode' ? 'steeringMethod' : key}`">{{ legend }}</legend><label v-for="[value, label] in options" class="controls-choice"><input type="radio" :name="`controls-${key}`" :data-controls="key" :value="value"><span :data-i18n="`controls.${key}.${value}`">{{ label }}</span></label></fieldset>
            <fieldset id="controls-brake-pull" class="controls-field" aria-describedby="controls-brake-note">
              <legend data-i18n="controls.brakePull">Pull to brake</legend>
              <label v-for="[value, label] in [['light', 'Light'], ['balanced', 'Balanced'], ['firm', 'Firm']]" :key="value" class="controls-choice">
                <input type="radio" name="controls-brake-pull" data-controls="brakePull" :value="value">
                <span :data-i18n="`controls.brakePull.${value}`">{{ label }}</span>
              </label>
              <p id="controls-brake-note" class="controls-note" data-i18n="controls.brakePull.note">Pull down to brake. Firm needs a longer pull.</p>
            </fieldset>
            <label class="ghost-setting"><input id="controls-rail-assist" type="checkbox" data-controls="railAssist" aria-describedby="controls-rail-assist-note"><span data-i18n="controls.railAssist">Rail assist</span></label>
            <p id="controls-rail-assist-note" class="controls-note" data-i18n="controls.railAssist.note">Off by default. Near a guardrail it turns the nose back parallel to the road. It never steers through corners: you still steer, drift or brake. Works the same with AUTO on or off.</p>
            <label class="controls-field controls-range"><span data-i18n="controls.sensitivity">Steering sensitivity</span> <output for="controls-sensitivity"></output><input id="controls-sensitivity" aria-label="Steering sensitivity" data-i18n-aria-label="controls.sensitivity" type="range" data-controls="sensitivity" min="0.4" max="1" step="0.1"></label>
            <p id="tilt-status" role="status" class="controls-note" data-i18n="controls.tiltNote">Tilt asks permission only when selected. Hold your phone comfortably to set neutral.</p>
            <button id="tilt-enable" class="controls-reset" data-i18n="controls.tiltEnable" hidden>Enable / recenter tilt</button>
          </section>
          <section class="controls-section" role="group" aria-labelledby="controls-keyboard-title" v-show="panelsView.keyboardSettings">
            <h4 id="controls-keyboard-title" data-i18n="controls.section.keyboard"></h4>
            <!-- v-show, not v-if: keymap-ui.ts binds these buttons once at startup. -->
            <fieldset class="controls-field keymap-field"><legend data-i18n="keymap.legend">Keyboard · select action, then press a key</legend><button v-for="action in ['throttle', 'brake', 'left', 'right', 'fly', 'boost', 'nitro']" class="keymap-binding" :data-rebind="action"><span :data-i18n="`keymap.${action}`">{{ action.toUpperCase() }}</span><b></b></button></fieldset>
            <p id="keymap-status" role="status" class="controls-note" data-i18n="keymap.fixed">Fixed shortcuts: Esc pause · R reset car · Backspace restart · C camera.</p>
            <button class="controls-reset" id="keymap-reset" data-i18n="keymap.reset">Reset keyboard</button>
          </section>
          <section class="controls-section" aria-labelledby="settings-driving-learn">
            <h4 id="settings-driving-learn" data-i18n="settings.learn">Learn and practice</h4>
            <div class="settings-action-row">
              <button class="controls-reset" id="guide-open" data-i18n="guide.open">How to play</button>
              <button class="controls-reset" id="tutorial-open" data-i18n="tutorial.start">Start interactive practice</button>
            </div>
          </section>
          <button class="controls-reset" id="controls-reset" data-i18n="controls.reset">Reset to defaults</button>
        </div>
</template>

<style scoped>
.controls-section { display: grid; gap: 2px; padding-block: 6px; border-top: 1px solid rgb(195 224 244 / .2); }
.controls-section h4 { margin: 3px 6px; color: #a3e8fb; font-size: 12px; }
#controls-brake-pull { flex-wrap: wrap; }
#controls-brake-note { flex-basis: 100%; margin: 0; }
#layout-edit { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-width: 0; white-space: normal; overflow-wrap: anywhere; background: #19384c; color: #d9f5ff; font-weight: 700; }
</style>
