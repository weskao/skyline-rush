<script setup lang="ts">
import Wave3CurrencyAmount from './Wave3CurrencyAmount.vue';
import type { Wave3DemoItem } from './wave3-demo-catalog.ts';
defineProps<{ item: Wave3DemoItem; locale: string }>();
defineEmits<{ open: [event: MouseEvent] }>();
</script>
<template>
  <div class="demo-studio-summary">
    <div><strong>{{ item.name[locale === 'zh-TW' ? 'zh-TW' : 'en'] }}</strong>
      <Wave3CurrencyAmount v-if="item.currency && item.demoPrice !== null" :currency="item.currency" :amount="item.demoPrice" :locale="locale" />
    </div>
    <button type="button" class="demo-studio-details-action" @click="$emit('open', $event)">{{ locale === 'zh-TW' ? '查看詳情' : 'View details' }}</button>
  </div>
</template>
