<script setup lang="ts">
import { computed } from 'vue';
import Wave3DemoArt from './Wave3DemoArt.vue';
import type { ExperienceSnapshot } from './wave3-experience-contract.ts';
import { demoCurrencyLabel } from './wave3-currency-view.ts';
import { secondaryWalletRows } from './wave3-demo-store-view.ts';
const props = defineProps<{ snapshot: ExperienceSnapshot; locale: string }>();
const secondaryWallet = computed(() => secondaryWalletRows(props.snapshot, props.locale));
const currencyLabel = (id: 'points') => demoCurrencyLabel(id, props.locale);
</script>
<template>
  <div class="demo-wallet-grid" role="status" aria-live="polite">
    <div class="demo-wallet demo-wallet-cell" data-demo-balance="points">
      <Wave3DemoArt id="demo-points" :size="26" />
      <span><strong>{{ snapshot.demoPoints.toLocaleString(locale) }}</strong> {{ currencyLabel('points') }}</span>
    </div>
    <div v-for="row in secondaryWallet" :key="row.currency" class="demo-wallet-cell" :data-demo-balance="row.currency">
      <Wave3DemoArt :id="row.art" :size="26" />
      <span><strong>{{ row.value.toLocaleString(locale) }}</strong> {{ row.label }}</span>
    </div>
  </div>
</template>
<style scoped>
.demo-wallet-grid { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
.demo-wallet-cell { --wallet-edge: #5478b6; display: flex; align-items: center; gap: 8px; min-width: 0;
  border: 1px solid var(--shop-border); border-inline-start: 3px solid var(--wallet-edge);
  border-radius: 4px 10px 4px 10px; padding: 7px clamp(5px, 1.6cqw, 14px);
  background: linear-gradient(112deg, color-mix(in srgb, var(--wallet-edge) 13%, #0c1a26), #0c1a26 70%); font-size: 11px; line-height: 1.2; color: #bfcee7; }
.demo-wallet { --wallet-edge: #62d1dc; }
.demo-wallet-cell[data-demo-balance="coins"] { --wallet-edge: #dba258; }
.demo-wallet-cell[data-demo-balance="diamonds"] { --wallet-edge: #a5a1ff; }
.demo-wallet-cell > span:not(.wave3-demo-art) { min-width: 0; overflow-wrap: anywhere; }
.demo-wallet-cell strong { display: block; margin-bottom: 2px; color: #f1f8ff; font-size: 18px;
  line-height: 1.12; font-variant-numeric: tabular-nums; }
.demo-wallet-cell :deep(.wave3-demo-art) { width: 26px; min-width: 26px; height: 26px; padding: 0; }
.demo-wallet-cell :deep(.artwork-img) { display: block; min-width: 0; min-height: 0; }
@media (max-width: 610px) {
  .demo-wallet-cell { gap: 4px; padding-block: 5px; }
  .demo-wallet-cell :deep(.wave3-demo-art) { width: 21px; min-width: 21px; height: 21px; }
  .demo-wallet-cell :deep(.artwork-img) { max-height: 21px; }
}
</style>
