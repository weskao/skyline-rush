<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { RACE_TRACKS } from './game.js';
import { UPCOMING_TRACKS } from './upcoming-tracks.ts';
import type { Locale } from './i18n.ts';
import { icons, ICON_ATTRS } from './icons.ts';
import { matchesTrackGalleryFilter, TRACK_GALLERY_FILTERS } from './track-gallery-filters.ts';
import CloseButton from './CloseButton.vue';
import MotorsportArtIcon from './MotorsportArtIcon.vue';

defineProps<{ locale: Locale }>();
const BASE_URL = import.meta.env.BASE_URL;
const galleryTracks = [...Object.keys(RACE_TRACKS), ...Object.keys(UPCOMING_TRACKS)];
const filterCounts = Object.fromEntries(TRACK_GALLERY_FILTERS.map(filter => [
  filter, galleryTracks.filter(id => matchesTrackGalleryFilter(id, filter)).length,
]));
// The poster replaces only the large gallery crop. Briefings and compact cards still use the panorama.
const PORTRAIT_GALLERY = '(min-width: 1200px) and (min-height: 701px)';
const UPCOMING_DESKTOP_POSTERS = new Set([
  'dune-tempest', 'monsoon-ruins', 'skyfall-archipelago',
  'volcanic-crown', 'stormline-megacity', 'frostbite-canyon',
]);
const folded = ref(false);
let foldObserver: MutationObserver | undefined;
onMounted(() => {
  const syncFold = () => { folded.value = document.body.hasAttribute('data-fold-axis'); };
  syncFold();
  foldObserver = new MutationObserver(syncFold);
  foldObserver.observe(document.body, { attributeFilter: ['data-fold-axis'] });
});
onUnmounted(() => foldObserver?.disconnect());
const failedPortraits = ref(new Set<string>());
function fallbackTeaser(event: Event, id: string) {
  if ((event.currentTarget as HTMLImageElement).currentSrc.includes('/track-posters/')) failedPortraits.value.add(id);
}
</script>

<template>
  <dialog id="track-chooser" class="track-chooser" aria-labelledby="track-chooser-title">
    <header class="track-chooser-heading">
      <div class="track-chooser-title-group">
        <span class="track-mobile-kicker" aria-hidden="true">{{ locale === 'zh-TW' ? '賽道圖庫' : 'TRACK ATLAS' }}</span>
        <h2 id="track-chooser-title" data-i18n="track.choose">Choose track</h2>
      </div>
      <CloseButton id="track-choose-close" :label="locale === 'zh-TW' ? '關閉賽道選擇' : 'Close track selection'">
        <span class="track-close-cross" aria-hidden="true">×</span>
        <MotorsportArtIcon class="track-close-mobile-art" name="back" fallback="←" />
        <svg class="track-close-back" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
          <path d="M20 12H5m0 0 6-6m-6 6 6 6"/>
        </svg>
      </CloseButton>
    </header>
    <div class="track-gallery-filters" role="group" aria-label="Track environment" data-i18n-aria-label="track.filter.heading">
      <button v-for="filter in TRACK_GALLERY_FILTERS" :key="filter" type="button" :data-track-filter="filter"
        :aria-pressed="filter === 'all'" aria-controls="lobby-track-options"
        :aria-description="locale === 'zh-TW' ? `${filterCounts[filter]} 條賽道` : `${filterCounts[filter]} tracks`">
        <span :data-i18n="'track.filter.' + filter"></span>
        <small class="track-filter-count" aria-hidden="true">{{ filterCounts[filter] }}</small>
      </button>
    </div>
    <div class="track-gallery-browse" role="group" aria-label="Browse tracks" data-i18n-aria-label="track.browse">
      <button id="track-gallery-prev" type="button" aria-label="Previous tracks" data-i18n-aria-label="track.browsePrevious" aria-controls="lobby-track-options" aria-disabled="true"><svg v-bind="ICON_ATTRS" v-html="icons.left"></svg></button>
      <button id="track-gallery-next" type="button" aria-label="Next tracks" data-i18n-aria-label="track.browseNext" aria-controls="lobby-track-options" aria-disabled="true"><svg v-bind="ICON_ATTRS" v-html="icons.right"></svg></button>
    </div>
      <div class="track-select" id="lobby-track-options" role="group" aria-label="Choose track" data-i18n-aria-label="track.choose">
        <div v-for="(track, id) in RACE_TRACKS" :key="id" class="track-card-shell"><button type="button" class="track-card-select" :data-track="id" :aria-pressed="id === 'coast'">
          <i class="track-preview upcoming-thumb" :class="`preview-${id}`" aria-hidden="true"><picture>
            <source v-if="!folded && !failedPortraits.has(id)" :media="PORTRAIT_GALLERY" type="image/webp" :srcset="`${BASE_URL}feature-assets/track-posters/${id}@3x.webp`" />
            <img :src="`${BASE_URL}track-teasers/${id}.jpg`" alt="" loading="lazy" @error="fallbackTeaser($event, id)" />
          </picture></i>
          <span class="track-route-map" aria-hidden="true"></span><strong>{{ track.name }}</strong><span>{{ track.length / 1000 }} KM <small></small></span>
        </button><button type="button" class="track-pack-action" :data-pack-for="id" aria-label="Download track assets" hidden><svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><circle class="track-pack-ring-base" cx="20" cy="20" r="15.9155"/><circle class="track-pack-ring-fill" cx="20" cy="20" r="15.9155"/><g class="track-pack-download-glyph" transform="translate(8 8)"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/></g><path class="track-pack-update-glyph" d="M28 15a9 9 0 1 0 1 10M28 9v7h-7"/><path class="track-pack-ready-glyph" d="m12 20 5 5 11-12"/></svg></button></div>
        <div v-for="(track, id) in UPCOMING_TRACKS" :key="id" class="track-card-shell"><button type="button" class="track-card-select upcoming-track-card" :data-upcoming-track="id" aria-pressed="false"><i class="track-preview upcoming-thumb" aria-hidden="true"><picture>
            <source v-if="UPCOMING_DESKTOP_POSTERS.has(id) && !folded && !failedPortraits.has(id)" :media="PORTRAIT_GALLERY" type="image/webp" :srcset="`${BASE_URL}feature-assets/track-posters/${id}-desktop.webp`" />
            <img :src="`${BASE_URL}${track.image}`" alt="" loading="lazy" @error="fallbackTeaser($event, id)" />
          </picture></i><span class="track-route-map" aria-hidden="true"></span><strong>{{ track.names.en }}</strong><span>{{ track.length / 1000 }} KM <small></small></span></button><button type="button" class="track-pack-action" :data-pack-for="id" aria-label="Download track assets" hidden><svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><circle class="track-pack-ring-base" cx="20" cy="20" r="15.9155"/><circle class="track-pack-ring-fill" cx="20" cy="20" r="15.9155"/><g class="track-pack-download-glyph" transform="translate(8 8)"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/></g><path class="track-pack-update-glyph" d="M28 15a9 9 0 1 0 1 10M28 9v7h-7"/><path class="track-pack-ready-glyph" d="m12 20 5 5 11-12"/></svg></button></div>
      </div>
    <footer class="track-chooser-footer"><div aria-live="polite"><img id="track-choose-art" alt="" loading="lazy" decoding="async" width="320" height="200"><button type="button" id="track-choose-map" class="track-route-map route-preview-trigger" aria-haspopup="dialog" aria-controls="route-map-preview" data-i18n-aria-label="route.zoom"></button><div><span class="track-mobile-kicker" aria-hidden="true">{{ locale === 'zh-TW' ? '賽道簡報' : 'ROUTE BRIEF' }}</span><strong id="track-choose-selection"></strong><small id="track-choose-state"></small><small id="track-choose-pack-version"></small><small id="track-choose-brief"></small></div><p id="track-choose-best" hidden><svg v-bind="ICON_ATTRS" v-html="icons.trophy"></svg><small data-i18n="track.classicBest"></small><time></time></p></div><span id="track-choose-pack-summary" role="status" aria-live="polite" tabindex="-1"></span><button type="button" id="track-choose-download-all" hidden><svg class="track-bulk-icon" viewBox="0 0 40 40" fill="none" aria-hidden="true"><circle class="track-pack-ring-base" cx="20" cy="20" r="15.9155"/><circle class="track-pack-ring-fill" cx="20" cy="20" r="15.9155"/><g class="track-pack-download-glyph" transform="translate(8 8)" v-html="icons.download"></g><path class="track-pack-update-glyph" d="M28 15a9 9 0 1 0 1 10M28 9v7h-7"/><path class="track-pack-ready-glyph" d="m12 20 5 5 11-12"/></svg><span class="track-download-label">Download all</span></button><button type="button" id="track-choose-confirm"><span>Confirm track</span><svg data-confirm-icon="arrow" v-bind="ICON_ATTRS" v-html="icons.arrow"></svg><MotorsportArtIcon data-confirm-icon="download" name="download" :size="18" fallback="↓" /><svg data-confirm-icon="refresh" v-bind="ICON_ATTRS"><path d="M20 10a8 8 0 1 0 .5 5M20 4v6h-6"/></svg></button></footer>
  </dialog>
</template>

<style src="./track-gallery-color.css"></style>

<style src="./track-required-update.css"></style>
