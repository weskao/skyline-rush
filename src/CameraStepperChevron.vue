<script setup lang="ts">
defineProps<{ previous?: boolean }>();
</script>

<template>
  <svg class="showcase-camera-chevron" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
    <path :d="previous ? 'M15.5 5 8.5 12l7 7' : 'M8.5 5 15.5 12l-7 7'" />
    <path class="showcase-chevron-glint" :d="previous ? 'M14 7 9 12' : 'M10 7 15 12'" />
  </svg>
</template>
