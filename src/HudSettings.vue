<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { activateHudMode, readHudMode, readHudWidgets, writeHudWidgets, readHudFeedback, writeHudFeedback, resetHudPreferences, type HudDisplayMode, type HudWidgets, type HudFeedback, readMinimapSize, writeMinimapSize, type MinimapSize, readMinimapScope, writeMinimapScope, type MinimapScope } from './control-settings.ts';
import { getLocale, onLocaleChange, t } from './i18n.ts';
const hudMode = ref<HudDisplayMode>(readHudMode());
const widgets = ref<HudWidgets>(readHudWidgets());
const feedback = ref<HudFeedback>(readHudFeedback());
const minimapSize = ref<MinimapSize>(readMinimapSize());
const minimapScope = ref<MinimapScope>(readMinimapScope());
const mapScopes = ['full', 'nearby'] as const;
function chooseMinimapScope(scope: MinimapScope): void {
  minimapScope.value = scope;
  document.body.dataset.minimapScope = scope;
  writeMinimapScope(scope);
}
const mapSizes = ['auto', 'small', 'medium', 'large'] as const;
function chooseMinimapSize(size: MinimapSize): void {
  minimapSize.value = size;
  document.body.dataset.minimapSize = size;
  writeMinimapSize(size);
}
function setHudFeedback(key: keyof HudFeedback, enabled: boolean): void {
  feedback.value = { ...feedback.value, [key]: enabled };
  writeHudFeedback(feedback.value);
}
function resetHudDefaults(): void {
  const defaults = resetHudPreferences();
  hudMode.value = defaults.mode;
  widgets.value = defaults.widgets;
  feedback.value = defaults.feedback;
  chooseMinimapSize('auto');
  minimapScope.value = readMinimapScope(undefined, globalThis.matchMedia?.('(pointer: coarse)').matches ?? false);
  document.body.dataset.minimapScope = minimapScope.value;
  document.body.dataset.hudMode = defaults.mode;
  applyWidgetVisibility();
}
function applyWidgetVisibility(): void {
  document.body.dataset.hudLeaderboardVisible = String(widgets.value.leaderboard);
  document.body.dataset.hudMapVisible = String(widgets.value.map);
  document.body.dataset.hudTelemetryVisible = String(widgets.value.telemetry);
}
function setWidget(key: keyof HudWidgets, enabled: boolean): void {
  widgets.value = { ...widgets.value, [key]: enabled };
  applyWidgetVisibility();
  writeHudWidgets(widgets.value);
}
const locale = ref(getLocale());
onUnmounted(onLocaleChange(value => { locale.value = value; }));
// Reading locale.value makes each label re-render on a language switch.
const tr = (key: string): string => t(key, undefined, locale.value);
onMounted(() => { document.body.dataset.hudMode = hudMode.value; document.body.dataset.minimapSize = minimapSize.value; document.body.dataset.minimapScope = minimapScope.value; applyWidgetVisibility(); });
function chooseHudMode(mode: HudDisplayMode): void {
  hudMode.value = activateHudMode(mode, document.body);
}
</script>
<template>
        <fieldset class="hud-mode-selector">
          <legend>{{ tr('hudSettings.legend') }}</legend>
          <label class="hud-choice"><input type="radio" name="hud-mode" value="hybrid" :checked="hudMode === 'hybrid'" @change="chooseHudMode('hybrid')"><span>{{ tr('hudSettings.hybrid') }}</span></label>
          <label class="hud-choice"><input type="radio" name="hud-mode" value="competitive" :checked="hudMode === 'competitive'" @change="chooseHudMode('competitive')"><span>{{ tr('hudSettings.competitive') }}</span></label>
          <div v-if="hudMode === 'competitive'" class="hud-widget-options">
            <label class="hud-choice"><input type="checkbox" :checked="widgets.leaderboard" @change="setWidget('leaderboard', !widgets.leaderboard)"><span>{{ tr('hudSettings.leaderboard') }}</span></label>
            <label class="hud-choice"><input type="checkbox" :checked="widgets.map" @change="setWidget('map', !widgets.map)"><span>{{ tr('hudSettings.map') }}</span></label>
            <label class="hud-choice"><input type="checkbox" :checked="widgets.telemetry" @change="setWidget('telemetry', !widgets.telemetry)"><span>{{ tr('hudSettings.telemetry') }}</span></label>
          </div>
          <fieldset class="minimap-size-options"><legend>{{ tr('hudSettings.mapSize') }}</legend>
            <label v-for="size in mapSizes" :key="size" class="hud-choice"><input type="radio" name="minimap-size" :value="size" :checked="minimapSize === size" @change="chooseMinimapSize(size)"><span>{{ tr('hudSettings.mapSize.' + size) }}</span></label>
          </fieldset>
          <fieldset class="minimap-size-options"><legend>{{ tr('hudSettings.mapScope') }}</legend>
            <label v-for="scope in mapScopes" :key="scope" class="hud-choice"><input type="radio" name="minimap-scope" :value="scope" :checked="minimapScope === scope" @change="chooseMinimapScope(scope)" @click="minimapScope === scope && chooseMinimapScope(scope)"><span>{{ tr('hudSettings.mapScope.' + scope) }}</span></label>
            <p class="minimap-scope-note">{{ tr('hudSettings.mapScope.note') }}</p>
          </fieldset>
          <label class="hud-choice"><input type="checkbox" :checked="feedback.sound" @change="setHudFeedback('sound', !feedback.sound)"><span>{{ tr('hudSettings.readySound') }}</span></label>
          <label class="hud-choice"><input type="checkbox" :checked="feedback.animation" @change="setHudFeedback('animation', !feedback.animation)"><span>{{ tr('hudSettings.readyAnimation') }}</span></label>
          <button type="button" class="hud-default" @click="resetHudDefaults()">{{ tr('hudSettings.reset') }}</button>
        </fieldset>
</template>
<style scoped>
.hud-mode-selector { border: 0; border-top: 1px solid rgb(190 215 230 / .25); margin: 12px 0; padding: 12px 0 0; min-width: 0; }
.hud-mode-selector legend { font-size: 12px; font-weight: 700; padding: 0 4px; }
/* .vfx-settings label spreads text from its control; HUD choices read control-first. */
.hud-choice { display: flex; justify-content: flex-start; align-items: center; gap: 9px; min-height: 44px; font-size: 12px; cursor: pointer; }
.hud-choice { border-radius: 6px; }
.hud-choice:has(input:checked) { background: rgb(143 229 255 / .10); }
.hud-choice:has(input:checked) > span { color: #b5edff; }
.hud-choice input { accent-color: #8fe5ff; min-width: 19px; min-height: 19px; flex-shrink: 0; }
.hud-default { min-height: 44px; }
.minimap-size-options { border: 0; padding: 0; margin: 8px 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.minimap-scope-note { grid-column: 1 / -1; margin: 0; font-size: 11px; line-height: 1.45; opacity: .8; overflow-wrap: anywhere; }
.hud-widget-options { border-left: 1px solid rgb(190 215 230 / .3); margin: 6px 0 6px 6px; padding-left: 12px; }
</style>
<style>
/* Zoom the canonical live SVG without changing HUD dimensions or enlarging strokes. */
.race-route-map svg[data-minimap-scope="nearby"]:not([data-streaming]) { overflow: hidden; }
.race-route-map svg[data-minimap-scope="nearby"]:not([data-streaming]) :is(.route-overview-line, .route-travelled, .route-driver, .route-finish) { vector-effect: non-scaling-stroke; }
.race-route-map svg[data-minimap-scope="nearby"]:not([data-streaming]) :is(.route-start, .route-finish) { r: .75px; }
/* Essential position, progress, speed and NITRO remain visible in both modes. */
@media (max-width: 760px) {
  body[data-hud-mode="hybrid"] #leaderboard { display: none; }
}
body[data-hud-leaderboard-visible="false"] #leaderboard { display: none; }
body[data-hud-telemetry-visible="false"] #style-score { display: none; }
/* On short landscape screens, rankings yield to the car, road and touch controls. */
@media (max-height: 390px) and (orientation: landscape) {
  body[data-hud-mode="competitive"] #leaderboard { display: none; }
}
</style>
