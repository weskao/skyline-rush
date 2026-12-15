<script setup lang="ts">
import GarageStatePill from './GarageStatePill.vue';
import Wave3CurrencyAmount from './Wave3CurrencyAmount.vue';
import type { Wave3DemoItem } from './wave3-demo-catalog.ts';
defineProps<{ item: Wave3DemoItem; locale: string; owned: boolean }>();
defineEmits<{ open: [event: MouseEvent] }>();
</script>
<template>
  <div class="demo-studio-summary">
    <div><strong>{{ item.name[locale === 'zh-TW' ? 'zh-TW' : 'en'] }}</strong>
      <GarageStatePill v-if="owned" state="demo-unlocked" :locale="locale" />
      <Wave3CurrencyAmount v-else-if="item.currency && item.demoPrice !== null" :currency="item.currency" :amount="item.demoPrice" :locale="locale" />
    </div>
    <button type="button" class="demo-studio-details-action garage-shop-action" @click="$emit('open', $event)">{{ locale === 'zh-TW' ? '查看詳情' : 'View details' }}</button>
  </div>
</template>
