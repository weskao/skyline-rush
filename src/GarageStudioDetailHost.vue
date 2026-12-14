<script setup lang="ts">
defineProps<{ active: boolean }>();
defineEmits<{ dismiss: [] }>();
</script>
<template>
  <Teleport to="#garage-studio-overlay" :disabled="!active" defer>
    <div v-if="active" class="demo-studio-scrim" aria-hidden="true" @click.stop="$emit('dismiss')"></div>
    <slot />
  </Teleport>
</template>
