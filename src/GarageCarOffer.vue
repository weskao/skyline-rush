<script setup lang="ts">
import { computed, inject, onUnmounted, ref, shallowRef } from 'vue';
import GarageEquipButton from './GarageEquipButton.vue';
import Wave3CurrencyAmount from './Wave3CurrencyAmount.vue';
import { demoCarAcquisitionBatch } from './acquisition-garage-actions.ts';
import { presentAcquisition } from './acquisition-reveal.ts';
import type { CarId } from './car-catalog.ts';
import { confirmDialog } from './confirm-dialog.ts';
import { t } from './i18n.ts';
import { demoCurrencyLabel, demoPersistenceLabel } from './wave3-currency-view.ts';
import { DEMO_QUOTE_LIFETIME_MS, sameDemoScope } from './wave3-experience-contract.ts';
import { wave3DemoExperience as port } from '#wave3-demo-race';

const props = defineProps<{ car: CarId; cost: number; locale: string }>();
const cue = inject<(name: string) => void>('game-audio-cue', () => {});
const tr = (en: string, zh: string) => props.locale === 'zh-TW' ? zh : en;
const amount = (value: number) => value.toLocaleString(props.locale);
const name = computed(() => t('car.' + props.car, undefined, props.locale));
const snapshot = shallowRef(port.getSnapshot());
const shortfall = computed(() => props.cost - snapshot.value.demoPoints);
const pending = ref(false);
const error = ref(false);
const unsubscribe = port.subscribe(value => { snapshot.value = value; error.value = false; });
onUnmounted(unsubscribe);

async function review(event: MouseEvent) {
  if (pending.value || shortfall.value > 0) return;
  const { car, cost, locale } = props;
  const opener = event.currentTarget as HTMLButtonElement;
  const card = opener.closest('.garage-cars')?.querySelector<HTMLButtonElement>(`[data-car="${car}"]`);
  const scope = port.getOperationScope();
  const { catalogVersion, demoPoints, persistence } = snapshot.value;
  if (demoPoints < cost) return;
  const quote = { scope, catalogVersion, cost, currency: 'points' as const, expiresAt: Date.now() + DEMO_QUOTE_LIFETIME_MS };
  const balance = amount(demoPoints - cost);
  cue('redeem-review');
  error.value = false;
  const accepted = await confirmDialog({
    title: tr(`Buy ${name.value}?`, `購買${name.value}？`),
    body: tr(`Spend ${amount(cost)} demo points. You’ll have ${balance} left.`, `花費 ${amount(cost)} 試玩點數，購買後剩餘 ${balance} 點。`),
    points: [demoPersistenceLabel(persistence, locale) + tr(' · Access ends if this demo resets or expires.', ' · 試玩資料重設或到期時，車輛會重新鎖定。')],
    confirm: tr('Confirm purchase', '確認購買'), cancel: tr('Cancel', '取消'),
  });
  if (!accepted || !opener.isConnected || !sameDemoScope(scope, port.getOperationScope())) return;
  pending.value = true;
  try {
    const receipt = await port.redeemPreview(car, quote);
    const batch = demoCarAcquisitionBatch(car, scope, receipt, port);
    if (batch) {
      card?.focus({ preventScroll: true });
      presentAcquisition(batch);
    } else if (sameDemoScope(scope, port.getOperationScope())) error.value = true;
  } catch {
    error.value = true;
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <div class="car-offer" :data-car-offer="car">
    <strong>{{ name }}</strong>
    <span>{{ demoCurrencyLabel('points', locale) }} <Wave3CurrencyAmount currency="points" :amount="snapshot.demoPoints" :locale="locale" /></span>
    <GarageEquipButton tone="purchase" :data-car-buy="car" :disabled="pending || shortfall > 0"
      :aria-label="tr('Buy ', '購買') + name + ' · ' + amount(cost) + ' ' + demoCurrencyLabel('points', locale)" @click="review">
      {{ tr('Buy car', '購買車輛') }} · <Wave3CurrencyAmount currency="points" :amount="cost" :locale="locale" />
    </GarageEquipButton>
    <span v-if="shortfall > 0" role="status">{{ tr(`Earn ${amount(shortfall)} more points from races or missions.`, `尚缺 ${amount(shortfall)} 點，完成比賽或領取任務獎勵即可累積。`) }}</span>
    <span v-else-if="error" role="status">{{ tr('Purchase unavailable. Please try again.', '目前無法購買，請重試。') }}</span>
  </div>
</template>

<style scoped>
.car-offer {
  display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap;
  gap: 6px 12px; margin: 4px 0 10px; font-size: 13px; color: #cfdaeb; overflow-wrap: anywhere;
}
.car-offer strong { color: #ffce73; }
</style>
