<template>
  <nav class="showcase-camera-dock" id="showcase-camera-dock" aria-label="Showcase camera" data-i18n-aria-label="vfx.view">
    <span class="showcase-camera-heading" data-i18n="showcase.heading">CAMERA VIEW</span>
    <div class="showcase-camera-actions">
      <button type="button" id="showcase-camera-prev" aria-label="Previous camera view" data-i18n-aria-label="showcase.previous"><svg class="showcase-camera-chevron" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M15.5 5 8.5 12l7 7" /><path class="showcase-chevron-glint" d="M14 7 9 12" /></svg></button>
      <span id="showcase-camera-name" role="status" aria-live="polite"></span>
      <button type="button" id="showcase-camera-next" aria-label="Next camera view" data-i18n-aria-label="showcase.next"><svg class="showcase-camera-chevron" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M8.5 5 15.5 12l-7 7" /><path class="showcase-chevron-glint" d="M10 7 15 12" /></svg></button>
    </div>
    <span class="showcase-camera-dots" id="showcase-camera-dots" aria-hidden="true"></span>
  </nav>
</template>
