<script setup lang="ts">
defineOptions({ inheritAttrs: false });
defineProps<{ locale: string }>();
</script>

<template>
  <p class="garage-car-trial" role="status">{{ locale === 'zh-TW' ? '此版本僅供預覽。' : 'Preview only in this version.' }}</p>
</template>
