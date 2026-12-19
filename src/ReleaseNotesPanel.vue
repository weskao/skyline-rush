<script setup lang="ts">
import { onUnmounted, ref } from 'vue';
import { getLocale, onLocaleChange, t } from './i18n.ts';
import { releaseView } from './release-view-state.ts';
import ReleaseMediaViewer, { type ZoomedMedia } from './ReleaseMediaViewer.vue';
import ReleasePlayBadge from './ReleasePlayBadge.vue';
import type { ReleaseClipView } from './ui-state-contracts.ts';
import CloseButton from './CloseButton.vue';
const locale = ref(getLocale());
onUnmounted(onLocaleChange(value => { locale.value = value; }));
const viewer = ref<InstanceType<typeof ReleaseMediaViewer> | null>(null);
function hideBrokenThumbnail(index: number) {
  const entry = releaseView.entries[index];
  if (entry) entry.image = '';
}
// The hero clip plays inline while the notes are open. It waits (and, if it was playing, resumes on the frame the viewer ended on) while any enlarged view is up.
let resumeHero = false, fromHero = false;
const heroVideo = () => document.querySelector<HTMLVideoElement>('#release-video');
function enlarge(media: ZoomedMedia, from: HTMLElement, hero = false) {
  const inline = heroVideo();
  resumeHero = !!inline && !inline.paused;
  inline?.pause();
  fromHero = hero;
  viewer.value?.open(hero && inline ? { ...media, startAt: inline.currentTime } : media, from);
}
function viewerClosed(time: number | null) {
  const inline = heroVideo();
  if (!inline) return;
  if (fromHero && time !== null) inline.currentTime = time;
  if (resumeHero && !releaseView.compact && document.querySelector('#whats-new-screen[open]')) inline.play().catch(() => { /* autoplay refused: the poster stays */ });
}
const zoomImage = (src: string, label: string, event: Event) => {
  const trigger = event.currentTarget as HTMLElement;
  // Zoom the file the browser actually chose for this device and orientation.
  enlarge({ kind: 'image', src: trigger.querySelector('img')?.currentSrc || src, label }, trigger);
};
const clipMedia = (clip: ReleaseClipView, label: string): ZoomedMedia => ({ kind: 'video', src: clip.src || clip.source, poster: clip.poster, source: clip.source, label });
// A highlight's poster opens its clip enlarged; the hero (playing inline) opens from its corner button, or from a tap on the clip itself.
const playClip = (clip: ReleaseClipView, label: string, event: Event, showTitle = false) =>
  enlarge({ ...clipMedia(clip, label), showTitle }, event.currentTarget as HTMLElement);
function zoomHero() {
  const clip = releaseView.heroVideo, from = document.getElementById('release-video-zoom');
  if (clip && from) enlarge(clipMedia(clip, releaseView.zoom.video), from, true);
}
</script>
<template>
  <dialog id="whats-new-screen" class="history-screen release-screen" data-scroll-cue aria-labelledby="release-title" aria-describedby="release-intro">
    <header class="release-header">
      <div>
        <small data-i18n="release.eyebrow">SKYLINE RUSH / RELEASE NOTES</small>
        <h2 id="release-title" data-i18n="release.title">What's new</h2>
        <p id="release-intro" class="release-intro" data-i18n="release.intro">See what's new for your next race.</p>
      </div>
      <CloseButton id="release-close" label="Close what's new" data-i18n-aria-label="release.close" />
    </header>
    <div id="release-versions" class="release-versions" data-scroll-cue role="tablist" aria-label="Versions" data-i18n-aria-label="release.versions">
      <button v-for="tab in releaseView.tabs" :key="tab.version" type="button" :id="tab.id" class="release-tab" :tabindex="tab.selected ? 0 : -1" :data-version="tab.version" role="tab" aria-controls="release-panel" :aria-selected="tab.selected">
        <span class="release-tab-version">{{ tab.label }}</span>
        <span :class="tab.latest ? 'release-tab-note release-tab-latest' : 'release-tab-note'">{{ tab.note }}</span>
        <span v-if="tab.unread" class="release-tab-unread"><span class="lobby-visually-hidden">{{ tab.unreadLabel }}</span></span>
      </button>
    </div>
    <section id="release-panel" class="release-panel" role="tabpanel" tabindex="0" :aria-labelledby="releaseView.panelLabel">
      <div class="release-meta"><span id="release-version">{{ releaseView.version }}</span><span id="release-date">{{ releaseView.date }}</span></div>
      <button v-if="releaseView.compact && releaseView.heroVideo" id="release-preview" type="button" class="release-preview"
        @click="playClip(releaseView.heroVideo, releaseView.zoom.video, $event)">
        <img :src="releaseView.heroVideo.poster" alt="">
        <span>{{ t('release.playPreview', undefined, locale) }}</span>
      </button>
      <div v-if="releaseView.heroVideo" class="release-hero-frame" :hidden="releaseView.compact">
        <video :key="releaseView.heroVideo.source" id="release-video" class="release-hero release-video" :data-variant="releaseView.heroVideo.variant" :data-source="releaseView.heroVideo.source"
          :src="releaseView.compact ? undefined : releaseView.heroVideo.src || undefined" :poster="releaseView.heroVideo.poster" muted loop playsinline preload="none" disablepictureinpicture
          :controls="releaseView.heroVideo.controls" :aria-hidden="releaseView.heroVideo.controls ? undefined : 'true'" @error="releaseView.heroVideo = null"
          @click="releaseView.heroVideo.controls || zoomHero()"></video>
        <button id="release-video-zoom" type="button" class="release-zoom-corner" :aria-label="releaseView.zoom.video" @click="zoomHero">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5h5v5M10 19H5v-5M19 5l-14 14" /></svg>
        </button>
      </div>
      <button id="release-hero-zoom" type="button" class="release-zoom" :aria-label="releaseView.zoom.image" :hidden="!releaseView.heroSrc || !!releaseView.heroVideo"
        @click="zoomImage(releaseView.heroSrc, releaseView.zoom.image, $event)">
        <img id="release-hero" class="release-hero" alt="" :src="releaseView.heroSrc || undefined" :hidden="!releaseView.heroSrc || !!releaseView.heroVideo" @error="releaseView.heroSrc = ''">
      </button>
      <div id="release-items" class="release-entries">
        <article v-for="(entry, index) in releaseView.entries" :key="index" class="release-entry" :data-kind="entry.kind">
          <button v-if="entry.video" type="button" class="release-zoom release-play" :aria-label="entry.playLabel" @click="playClip(entry.video, entry.title, $event, true)">
            <img :src="entry.video.poster" alt="" loading="lazy" @error="entry.video = null">
            <ReleasePlayBadge />
          </button>
          <button v-else-if="entry.image" type="button" class="release-zoom" :aria-label="entry.zoomLabel" @click="zoomImage(entry.image, entry.title, $event)">
            <picture>
              <source v-if="entry.responsiveImages?.tabletPortrait" media="(orientation: portrait) and (min-width: 650px)" :srcset="entry.responsiveImages.tabletPortrait">
              <source v-if="entry.responsiveImages?.portrait" media="(orientation: portrait)" :srcset="entry.responsiveImages.portrait">
              <source v-if="entry.responsiveImages?.landscape" media="(orientation: landscape) and (max-width: 960px)" :srcset="entry.responsiveImages.landscape">
              <source v-if="entry.responsiveImages?.tablet" media="(max-width: 1399px)" :srcset="entry.responsiveImages.tablet">
              <source v-if="entry.responsiveImages?.desktop" media="(min-width: 1400px)" :srcset="entry.responsiveImages.desktop">
              <img :src="entry.image" alt="" loading="lazy" @error="hideBrokenThumbnail(index)">
            </picture>
          </button>
          <div><span class="release-kind">{{ entry.kindLabel }}</span><strong>{{ entry.title }}</strong><p>{{ entry.description }}</p></div>
          <ul v-if="entry.gallery?.length" class="release-gallery" :aria-label="entry.title">
            <li v-for="art in entry.gallery" :key="art.id" :data-gallery-item="art.id">
              <button v-if="art.image" type="button" class="release-zoom" :aria-label="art.zoomLabel" @click="zoomImage(art.image, art.title, $event)">
                <img :src="art.image" alt="" loading="lazy" decoding="async" @error="art.image = ''">
              </button>
              <span>{{ art.title }}</span>
            </li>
          </ul>
        </article>
      </div>
    </section>
    <footer class="release-footer">
      <button type="button" class="primary-button" id="release-continue" data-i18n="release.continue">Continue</button>
    </footer>
    <ReleaseMediaViewer ref="viewer" :close-label="releaseView.zoom.close" :pause-label="releaseView.zoom.pause" :resume-label="releaseView.zoom.resume" @closed="viewerClosed" />
  </dialog>
</template>
<style scoped>
/* Keep the dialog entrance; individual cards must stay flat under its sticky chrome. */
.release-screen[open] .release-entry { animation: none; }
.release-panel { display: grid; grid-template-columns: minmax(0, 1fr); row-gap: 12px; }
.release-meta { margin: 0; }
.release-entry:has(> .release-gallery):not(:has(> .release-zoom)) { grid-template-columns: minmax(0, 1fr); }
.release-gallery { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 103px), 1fr)); gap: 8px; margin: 0; padding: 0; list-style: none; }
.release-gallery li { min-width: 0; display: grid; align-content: start; gap: 4px; text-align: center; }
.release-gallery button { min-height: 44px; }
.release-gallery img { display: block; aspect-ratio: 1; max-height: 100px; object-fit: contain; }
.release-gallery span { font-size: 12px; color: #bfd0dc; overflow-wrap: anywhere; }
@media (max-height: 420px) and (orientation: landscape) {
  .release-panel { row-gap: 8px; }
}
.release-zoom { display: block; width: 100%; padding: 0; border: 0; border-radius: 8px; background: none; cursor: zoom-in; }
.release-zoom[hidden] { display: none; }
.release-zoom picture { display: block; width: 100%; }
/* Tapping a picture or clip, or getting focus back when its enlarged view closes, never flashes a focus ring. */
.release-zoom, .release-zoom-corner, .release-hero-frame video, .release-play { -webkit-tap-highlight-color: transparent; }
/* Hugs the centered clip so the enlarge button sits on its corner: 480 px wide landscape, height-sized portrait. */
.release-hero-frame { position: relative; width: min(100%, 480px); margin-inline: auto; }
.release-hero-frame[hidden] { display: none; }
.release-hero-frame:has(video[data-variant="mobile"]) { width: fit-content; }
/* A tap on the playing hero enlarges it, like a picture; with controls (reduced motion) the clip keeps its own pointer. */
.release-hero-frame video:not([controls]) { cursor: zoom-in; }
/* A highlight's poster is a play action, not a zoom. */
.release-play { position: relative; display: block; width: 100%; padding: 0; border: 0; border-radius: 8px; background: none; cursor: pointer; }
.release-play :deep(.release-play-badge) { --badge: 36px; }
.release-preview { display: flex; justify-self: start; align-items: center; gap: 10px; min-height: 44px; padding: 4px 12px 4px 4px; border: 1px solid #5c7488; border-radius: 8px; background: #1b3044; color: #eefbff; font: inherit; cursor: pointer; }
.release-preview img { width: 72px; height: 44px; object-fit: cover; border-radius: 4px; }
.release-preview:focus-visible, .release-zoom:focus-visible, .release-zoom-corner:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }
.release-zoom[data-focus-returned], .release-zoom-corner[data-focus-returned] { outline: none; } /* set by ReleaseMediaViewer until blur */
.release-zoom-corner { position: absolute; top: 8px; right: 8px; width: 44px; height: 44px; padding: 0; border: 1px solid rgb(150 227 255 / .35); border-radius: 50%;
  background: rgb(8 16 28 / .78); color: #eefbff; display: grid; place-items: center; cursor: pointer; }
/* Drawn, not a "⤢" glyph: fallback fonts (Android) offset the glyph inside the circle. */
.release-zoom-corner svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
</style>
