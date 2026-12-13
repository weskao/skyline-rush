<script setup lang="ts">
import MotorsportArtIcon from './MotorsportArtIcon.vue';
defineProps<{ name: 'airflow' | 'settings' }>();
</script>

<template>
  <MotorsportArtIcon class="toolbar-artwork" :name="name" :size="name === 'airflow' ? 18 : 22"
    :fallback="name === 'airflow' ? '≈' : '⚙'" />
</template>
