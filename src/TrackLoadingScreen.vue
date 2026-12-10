<template>
  <div id="track-loading" class="track-loading" role="status" aria-live="polite" tabindex="-1" hidden>
    <div class="track-loading-body">
      <div class="track-loading-poster" aria-hidden="true"></div>
      <div class="track-loading-copy">
        <span class="track-loading-kicker"></span>
        <strong class="track-loading-name"></strong>
        <span class="track-loading-meta"></span>
        <div class="track-loading-rail" aria-hidden="true"><i class="track-loading-fill"></i></div>
        <small class="track-loading-status"></small>
      </div>
    </div>
  </div>
</template>

<style src="./track-loading.css"></style>
