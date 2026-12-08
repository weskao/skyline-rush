<script setup lang="ts">
import { ref, watch } from 'vue';
import { modeGalleryVisible } from './race-mode-gallery-ui.ts';
import ModeGalleryHeading from './ModeGalleryHeading.vue';
import RaceModeGlyph from './RaceModeGlyph.vue';

const layout = ref<HTMLElement>();
watch(modeGalleryVisible, visible => {
  // A keyboard opener already focuses the selected card and may scroll it into view.
  if (visible && layout.value && !layout.value.contains(document.activeElement)) layout.value.scrollTop = 0;
}, { flush: 'post' });
</script>

<template>
  <section class="mode-gallery-page" id="lobby-mode-options" data-setup-atmosphere aria-labelledby="mode-gallery-title" hidden>
    <ModeGalleryHeading />
    <div ref="layout" class="mode-gallery-layout" data-scroll-cue>
      <aside id="mode-gallery-briefing" data-scroll-cue aria-labelledby="mode-gallery-briefing-title">
        <h3 id="mode-gallery-briefing-title" data-i18n="mode.galleryBriefing">Mode briefing</h3>
        <p id="mode-gallery-description" class="mode-gallery-description"></p>
        <div id="mode-gallery-rules-target"></div>
      </aside>
      <div id="mode-gallery-catalog" data-scroll-cue>
        <button type="button" data-race-mode="classic" aria-pressed="true"><RaceModeGlyph mode="classic" /><span data-i18n="mode.classic">Classic Race</span></button>
        <button type="button" data-race-mode="endless" data-mode-plate="time" aria-pressed="false"><RaceModeGlyph mode="endless" featured /><span data-i18n="mode.endless">Endless Highway</span></button>
        <button type="button" data-race-mode="elimination" aria-pressed="false"><RaceModeGlyph mode="elimination" /><span data-i18n="mode.elimination">Elimination</span></button>
        <h3 class="mode-gallery-section" data-i18n="mode.galleryMore">More race modes</h3>
        <button type="button" data-race-mode="custom" aria-pressed="false"><RaceModeGlyph mode="custom" /><span data-i18n="mode.custom">Custom Race</span></button>
        <button type="button" data-race-mode="free" aria-pressed="false"><RaceModeGlyph mode="free" /><span data-i18n="mode.free">Free Drive</span></button>
        <button type="button" data-race-mode="gauntlet" aria-pressed="false"><RaceModeGlyph mode="gauntlet" /><span data-i18n="mode.gauntlet">Obstacle Run</span></button>
        <button type="button" data-race-mode="checkpoint" aria-pressed="false"><RaceModeGlyph mode="checkpoint" /><span data-i18n="mode.checkpoint">Checkpoint Rush</span></button>
        <button type="button" data-race-mode="cup" aria-pressed="false"><RaceModeGlyph mode="cup" /><span data-i18n="mode.cup">Championship Cup</span></button>
        <button type="button" data-race-mode="stunt" aria-pressed="false"><RaceModeGlyph mode="stunt" /><span data-i18n="mode.stunt">Stunt Attack</span></button>
        <button type="button" data-race-mode="time" data-mode-plate="endless" aria-pressed="false"><RaceModeGlyph mode="time" /><span data-i18n="mode.time">Time Attack</span></button>
        <button type="button" data-race-mode="circuit" aria-pressed="false"><RaceModeGlyph mode="circuit" /><span data-i18n="mode.circuit">Circuit Race</span></button>
        <button type="button" data-race-mode="eventlab" aria-pressed="false"><RaceModeGlyph mode="eventlab" /><span data-i18n="mode.eventlab">Event Lab</span></button>
      </div>
    </div>
  </section>
</template>

<style src="./mode-gallery-page.css"></style>
<style src="./race-gallery-finish.css"></style>
