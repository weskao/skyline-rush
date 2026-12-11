<script setup lang="ts">
import HudSettings from './HudSettings.vue';
import ToolbarArtwork from './ToolbarArtwork.vue';
import { VFX_RANGES, vfxLabelKey } from './vfx-settings.ts';
</script>

<template>
  <button id="airflow-toggle" aria-pressed="false" aria-keyshortcuts="V" title="Toggle airflow · V" data-i18n-title="aero.toggleTitle"><ToolbarArtwork name="airflow" /><span data-i18n="settings.airflowPreview">Airflow preview</span><kbd aria-hidden="true">V</kbd></button>
  <div id="vfx-panel">
    <div class="vfx-settings">
      <section class="settings-option-group" aria-labelledby="settings-visual-title">
        <h4 id="settings-visual-title" data-i18n="settings.visuals">Visual effects</h4>
        <label><span data-i18n="settings.effectsSwitch">Enable effects</span> <input type="checkbox" data-vfx="enabled" aria-describedby="settings-visual-help"></label>
        <label><span data-i18n="vfx.preset">Visual style</span> <select data-vfx="preset"><option value="realistic" data-i18n="vfx.preset.realistic">Realistic</option><option value="cinematic" data-i18n="vfx.preset.cinematic">Cinematic</option><option value="extreme" data-i18n="vfx.preset.extreme">Extreme · sci-fi</option></select></label>
        <small id="settings-visual-help" class="settings-option-help" data-i18n="vfx.subline"></small>
      </section>
      <section class="settings-option-group" aria-labelledby="settings-performance-title">
        <h4 id="settings-performance-title" data-i18n="settings.performance">Performance</h4>
        <label><span data-i18n="vfx.quality">Quality</span> <select data-vfx="quality"><option value="low" data-i18n="vfx.quality.low">Low</option><option value="medium" data-i18n="vfx.quality.medium">Medium</option><option value="high" data-i18n="vfx.quality.high">High</option><option value="ultra" data-i18n="vfx.quality.ultra">Ultra</option></select></label>
        <label><span data-i18n="vfx.fps">Target FPS</span> <select id="target-fps" aria-label="Target FPS" data-i18n-aria-label="vfx.fps" aria-describedby="settings-fps-help"><option value="auto" data-i18n="vfx.fps.auto">Auto</option><option value="30">30 FPS</option><option value="60">60 FPS</option><option value="90">90 FPS</option><option value="120">120 FPS</option></select></label>
        <small id="settings-fps-help" class="settings-option-help" data-i18n="vfx.fps.note">Auto holds a steady 60 FPS and drops to 30 only after sustained missed frames. 90/120 FPS are manual and need browser and display support; Quality stays independent.</small>
        <label><span data-i18n="vfx.adaptiveResolution">Adaptive resolution</span> <input type="checkbox" id="adaptive-resolution" aria-describedby="settings-resolution-help"></label>
        <small id="settings-resolution-help" class="settings-option-help" data-i18n="vfx.adaptiveResolution.note">Off by default. When on, sustained frame drops lower render resolution slightly before FPS; your Quality choice is never changed.</small>
      </section>
      <section class="settings-option-group" aria-labelledby="settings-camera-title">
        <h4 id="settings-camera-title" data-i18n="settings.cameraAndAero">Camera and airflow</h4>
        <label><span data-i18n="vfx.aeroMode">Aerodynamics</span> <select data-vfx="aeroMode"><option value="drag" data-i18n="vfx.aeroMode.drag">Low drag</option><option value="downforce" data-i18n="vfx.aeroMode.downforce">High downforce</option></select></label>
        <label><span data-i18n="vfx.view">Showcase camera</span> <select data-vfx="view"><option value="drive" data-i18n="vfx.view.drive">Driving camera</option><option value="front" data-i18n="vfx.view.front">Front</option><option value="rear" data-i18n="vfx.view.rear">Rear</option><option value="left" data-i18n="vfx.view.left">Left</option><option value="right" data-i18n="vfx.view.right">Right</option><option value="orbit" data-i18n="vfx.view.orbit">Orbit</option></select></label>
      </section>
      <section class="settings-option-group" aria-labelledby="settings-comfort-title">
        <h4 id="settings-comfort-title" data-i18n="settings.comfort">Comfort and feedback</h4>
        <label><span data-i18n="vfx.comfortable">Comfort mode</span> <input type="checkbox" data-vfx="comfortable" aria-describedby="settings-comfort-help"></label>
        <small id="settings-comfort-help" class="settings-option-help" data-i18n="vfx.comfortNote">Comfort removes flashes, shake, afterimages and blur. System reduced-motion preferences are always respected.</small>
        <label><span data-i18n="vfx.haptics">Haptic feedback</span> <input type="checkbox" data-vfx="haptics"></label>
        <label><span data-i18n="cinematic.skipAlways">Always skip the pre-race cinematic</span> <input id="always-skip-race-prelude" type="checkbox"></label>
      </section>
      <details class="vfx-tuning"><summary data-i18n="vfx.tuning">Fine tuning</summary><label v-for="([label, min, max, step], key) in VFX_RANGES" class="vfx-range"><span :data-i18n="vfxLabelKey(key)">{{ label }}</span><output :for="`vfx-${key}`"></output><input :id="`vfx-${key}`" :aria-label="String(label)" :data-i18n-aria-label="vfxLabelKey(key)" :data-vfx="key" type="range" :min="min" :max="max" :step="step"></label></details>
      <HudSettings />
      <button id="vfx-reset" data-i18n="vfx.reset">Reset visual settings</button>
    </div>
  </div>
</template>
