<script setup lang="ts">
import { computed, inject, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';
import Wave3CurrencyAmount from './Wave3CurrencyAmount.vue';
import { garagePlaytestStorage } from '#garage-playtest-storage';
import { t } from './i18n.ts';
import { garageCars, garageStudioView } from './garage-view-state.ts';
import { clearWheelRimPreview, previewWheelRim } from './wheel-rim-preference.ts';
import { WHEEL_RIMS, wheelRim, type WheelRimPick } from './wheel-rim-catalog.ts';
import { DEMO_QUOTE_LIFETIME_MS, sameDemoScope, type DemoRedemptionQuote, type Wave3ExperiencePort } from './wave3-experience-contract.ts';

const props = defineProps<{ port: Wave3ExperiencePort; locale: string; active: boolean; store?: boolean }>();
const cue = inject<(name: string) => void>('game-audio-cue', () => {});
const lang = computed(() => props.locale === 'zh-TW' ? 'zh-TW' : 'en');
const tr = (en: string, zh: string) => lang.value === 'zh-TW' ? zh : en;
const snapshot = shallowRef(props.port.getSnapshot());
const car = computed(() => garageCars.previewCar ?? garageStudioView.car);
const equipped = computed(() => snapshot.value.equippedWheelRims?.[car.value] ?? 'factory');
const coins = computed(() => snapshot.value.demoEconomy?.coins ?? 0);
const open = ref(!!props.store);
const pending = ref(false);
const selection = ref<WheelRimPick | null>(null);
const picked = computed(() => selection.value ?? equipped.value);
const offer = computed(() => wheelRim(picked.value));
const owns = (id: WheelRimPick) => snapshot.value.demoInventory.includes(id);
const canApply = (id: WheelRimPick) => garagePlaytestStorage || id === 'factory' || owns(id);
const message = ref('');
const quote = shallowRef<(DemoRedemptionQuote & { item: WheelRimPick }) | null>(null);
const panel = ref<HTMLElement>();
const action = ref<HTMLButtonElement>();
const confirm = ref<HTMLButtonElement>();
const close = () => {
  if (selection.value !== null) clearWheelRimPreview();
  selection.value = null;
  quote.value = null;
  message.value = '';
};
let scope = props.port.getOperationScope();
const unsubscribe = props.port.subscribe(value => {
  const current = props.port.getOperationScope();
  if (!sameDemoScope(scope, current)) close();
  scope = current;
  snapshot.value = value;
});
let dialog: HTMLDialogElement | null | undefined;
function onDialogClose() {
  if (dialog?.open) return;
  close();
  if (!props.store) open.value = false;
}
onMounted(() => {
  dialog = panel.value?.closest('dialog');
  dialog?.addEventListener('close', onDialogClose);
});
onUnmounted(() => {
  dialog?.removeEventListener('close', onDialogClose);
  unsubscribe();
  close();
});
watch([() => props.active, car, () => garageStudioView.page], () => {
  close();
  if (!props.active) open.value = false;
}, { flush: 'sync' });

function select(style: WheelRimPick) {
  selection.value = style;
  previewWheelRim(car.value, style);
  quote.value = null;
  message.value = '';
  cue('ui');
}
async function review() {
  if (!offer.value || coins.value < offer.value.cost || pending.value) return;
  quote.value = { item: offer.value.id, scope: props.port.getOperationScope(),
    expiresAt: Date.now() + DEMO_QUOTE_LIFETIME_MS, catalogVersion: snapshot.value.catalogVersion,
    currency: 'coins', cost: offer.value.cost };
  cue('redeem-review');
  await nextTick();
  confirm.value?.focus();
}
async function buy() {
  const request = quote.value;
  if (!request || pending.value) return;
  pending.value = true;
  try {
    const result = await props.port.redeemPreview(request.item, request);
    if (quote.value !== request) return;
    message.value = result.status === 'completed'
      ? tr('Purchased. Apply it to this car when ready.', '購買成功。現在可以套用到這台車。')
      : result.status === 'duplicate' ? tr('Already purchased.', '已購買。')
      : result.status === 'insufficient-demo-coins' ? tr('Not enough Demo Coins.', '試玩金幣不足。')
      : tr('Price review expired or unavailable. Try again.', '確認已逾時或無法購買，請重試。');
    cue(result.status === 'completed' ? 'equip-confirmed' : 'action-unavailable');
  } catch {
    if (quote.value === request) message.value = tr('Purchase unavailable. Try again.', '目前無法購買，請重試。');
  } finally {
    pending.value = false;
    if (quote.value === request) {
      quote.value = null;
      await nextTick();
      action.value?.focus();
    }
  }
}
async function apply() {
  const target = car.value, style = picked.value;
  const requestScope = props.port.getOperationScope();
  if (pending.value || !canApply(style) || garageCars.access[target] === 'locked') return;
  pending.value = true;
  try {
    const result = await props.port.equipWheelRim?.(target, style, requestScope);
    if (!props.active || target !== car.value || !sameDemoScope(requestScope, props.port.getOperationScope())) return;
    if (result?.status === 'completed' || result?.status === 'duplicate') {
      close();
      message.value = tr('Applied. This car will use it in races.', '已套用。這台車比賽時會使用此輪框。');
      cue('equip-confirmed');
      await nextTick();
      panel.value?.querySelector<HTMLButtonElement>('[data-rim-style][aria-pressed="true"]')?.focus({ preventScroll: true });
    } else message.value = tr('Could not apply. Try again.', '無法套用，請重試。');
  } catch {
    if (props.active && target === car.value) message.value = tr('Could not apply. Try again.', '無法套用，請重試。');
  } finally { pending.value = false; }
}
function cancel() {
  if (pending.value) return;
  quote.value = null;
  void nextTick(() => action.value?.focus());
}
function toggle(event: Event) {
  open.value = (event.currentTarget as HTMLDetailsElement).open;
  if (!open.value) close();
}
const art = (file: string) => `${import.meta.env.BASE_URL}feature-assets/wheel-rims/${file}.webp`;
</script>

<template>
  <component ref="panel" :is="store ? 'section' : 'details'" class="wheel-shop" :open="store ? undefined : open" :data-rim-panel="store ? 'store' : 'garage'" @toggle="toggle">
    <summary v-if="!store">{{ tr('Wheel Rim Studio', '輪框工作室') }}</summary>
    <div v-if="store || open" class="wheel-shop-content" @keydown.esc="quote && !$event.defaultPrevented && ($event.preventDefault(), $event.stopPropagation(), cancel())">
      <header :class="{ 'rim-pit-rail': store }">
        <div v-if="store" class="rim-pit-identity">
          <span class="rim-pit-label">{{ tr('Wheel collection', '輪框展區') }}</span>
          <strong>{{ t('car.' + car, undefined, locale) }}</strong>
        </div>
        <strong v-else>{{ t('car.' + car, undefined, locale) }}</strong>
        <Wave3CurrencyAmount currency="coins" :amount="coins" :locale="locale" />
      </header>
      <p v-if="garagePlaytestStorage">{{ tr('Apply any rim for testing. Each car keeps its own selection until reload.', '可直接試用任一輪框。每台車的選擇保留至重新載入。') }}</p>
      <p v-else>{{ tr('Buy once with Demo Coins. Apply separately to each car. No real-money payment.', '使用試玩金幣購買一次，每台車可各自套用。不涉及真實貨幣付款。') }}</p>
      <div class="rim-options" role="group" :aria-label="tr('Preview wheel rims', '預覽輪框')">
        <button type="button" class="rim-card" data-rim-style="factory" :disabled="pending"
          :aria-pressed="picked === 'factory'" @click="select('factory')">
          <span v-if="store" class="rim-card-code" aria-hidden="true">OEM</span>
          <span class="rim-card-art"><span class="rim-factory-icon" aria-hidden="true"></span></span>
          <span class="rim-card-name">{{ tr('Factory', '原廠') }}</span>
          <small v-if="equipped === 'factory'" class="rim-card-state" data-state="equipped">{{ tr('Applied', '已套用') }}</small>
        </button>
        <button v-for="(rim, index) in WHEEL_RIMS" :key="rim.id" type="button" class="rim-card" :data-rim-style="rim.id"
          :aria-pressed="picked === rim.id" :disabled="pending" @click="select(rim.id)">
          <span v-if="store" class="rim-card-code" aria-hidden="true">{{ '0' + (index + 1) }}</span>
          <span class="rim-card-art"><img :src="art(rim.file)" width="72" height="72" alt="" :loading="store ? 'eager' : 'lazy'" draggable="false"></span>
          <span class="rim-card-name">{{ rim.name[lang] }}</span>
          <small v-if="equipped === rim.id" class="rim-card-state" data-state="equipped">{{ tr('Applied', '已套用') }}</small>
          <small v-else-if="owns(rim.id)" class="rim-card-state" data-state="owned">{{ tr('Purchased', '已購買') }}</small>
          <Wave3CurrencyAmount v-else-if="!garagePlaytestStorage" currency="coins" :amount="rim.cost" :locale="locale" />
        </button>
      </div>
      <div v-if="offer" class="rim-finish" data-rim-finish>
        <span>{{ tr('Finish', '金屬表面') }}</span>
        <strong>{{ offer.finish[lang] }}</strong>
      </div>
      <div v-if="quote" class="rim-actions" role="group" :aria-label="tr('Confirm wheel rim purchase', '確認購買輪框')">
        <p>{{ tr('Balance after purchase:', '購買後剩餘：') }}
          <Wave3CurrencyAmount currency="coins" :amount="Math.max(0, coins - quote.cost)" :locale="locale" />
        </p>
        <button ref="confirm" type="button" data-rim-confirm :disabled="pending" @click="buy">{{ tr('Confirm purchase', '確認購買') }}</button>
        <button type="button" :disabled="pending" @click="cancel">{{ tr('Cancel', '取消') }}</button>
      </div>
      <div v-else class="rim-actions">
        <button v-if="canApply(picked)" ref="action" type="button" data-rim-apply
          :disabled="pending || equipped === picked || garageCars.access[car] === 'locked'" @click="apply">
          {{ equipped === picked ? tr('Applied', '已套用') : tr('Apply to this car', '套用到此車') }}
        </button>
        <button v-else-if="offer" ref="action" type="button" data-rim-review
          :disabled="pending || coins < offer.cost" @click="review">
          {{ tr('Buy rim', '購買輪框') }} · <Wave3CurrencyAmount currency="coins" :amount="offer.cost" :locale="locale" />
        </button>
        <button v-if="selection !== null" type="button" :disabled="pending" @click="close">{{ tr('End preview', '結束預覽') }}</button>
        <p v-if="canApply(picked) && garageCars.access[car] === 'locked'">{{ tr('Unlock this car or start its test drive to apply.', '解鎖或開始試駕後即可套用。') }}</p>
        <p v-else-if="offer && !canApply(picked) && coins < offer.cost">{{ tr('Demo Coins needed:', '尚缺試玩金幣：') }}
          <Wave3CurrencyAmount currency="coins" :amount="offer.cost - coins" :locale="locale" />
        </p>
      </div>
      <p v-if="message" role="status">{{ message }}</p>
    </div>
  </component>
</template>

<style scoped>
.wheel-shop { border: 1px solid #3e5970; border-radius: 12px; background: linear-gradient(155deg, #142538, #0b1725 70%); color: #e4edf6; margin-block: 8px; }
.wheel-shop summary {
  box-sizing: border-box; display: flex; align-items: center; justify-content: space-between; gap: 8px;
  min-height: 44px; padding: 12px; cursor: pointer; font-weight: 750;
}
.wheel-shop summary::-webkit-details-marker { display: none; }
.wheel-shop summary::after {
  content: ''; width: 7px; height: 7px; flex: none; margin-inline-end: 3px;
  border-inline-end: 2px solid currentColor; border-block-end: 2px solid currentColor; transform: rotate(45deg);
}
.wheel-shop[open] summary::after { transform: rotate(225deg); }
.wheel-shop-content { display: grid; gap: 9px; padding: 0 10px 10px; min-width: 0; }
.wheel-shop-content header, .rim-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.wheel-shop[data-rim-panel="store"] .wheel-shop-content { padding-top: 10px; }
.wheel-shop-content header { justify-content: space-between; }
.wheel-shop-content p { margin: 0; color: #bdc9d6; font-size: 12px; line-height: 1.45; }
.rim-options { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 88px), 1fr)); gap: 6px; }
.wheel-shop :is(button, summary):focus-visible { outline: 2px solid #9cddf3; outline-offset: -3px; }
.wheel-shop button { background: #15293b; border: 1px solid #486276; border-radius: 7px; min-height: 44px; padding: 6px; color: inherit; font: inherit; cursor: pointer; }
.rim-options button {
  display: flex; flex-direction: column; align-items: center; justify-content: start; gap: 2px;
  min-width: 0; font-size: 11px; overflow-wrap: anywhere; text-align: center;
  background: radial-gradient(ellipse at 48% 29%, #344859, transparent 60%), linear-gradient(#172735, #101d2a);
}
.rim-options button[aria-pressed="true"] { border-color: var(--garage-select-edge); background: var(--garage-select-face); box-shadow: var(--garage-select-rail), var(--garage-select-glow); }
.rim-card-name { font-weight: 700; line-height: 1.25; }
.rim-card-art { display: grid; place-items: center; width: 100%; }
.rim-options button > small { color: #b6d8e3; }
.rim-options img, .rim-factory-icon { width: min(100%, 72px); height: auto; aspect-ratio: 1; object-fit: contain; }
.rim-factory-icon {
  background: radial-gradient(circle, #a3acb5 0 8%, #15232f 9% 23%, transparent 24% 55%, #677887 56% 63%, transparent 64%),
    repeating-conic-gradient(from -12deg, #8798a6 0 14deg, #1a2d3c 16deg 58deg, #526777 60deg 72deg);
  clip-path: circle(40%);
}
.rim-finish {
  display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 10px;
  padding: 6px 8px; border-inline-start: 2px solid #7595a7; background: #0b1723; font-size: 11px;
}
.rim-finish span { color: #b7c9d7; }
.wheel-shop button:disabled { opacity: .65; cursor: default; }
.rim-actions [data-rim-review], .rim-actions [data-rim-confirm] { border-color: #d6a964; }
@media (hover: hover) { .rim-options button:not(:disabled):hover { border-color: #92acbc; } }
@media (forced-colors: active) {
  .rim-options button[aria-pressed="true"] { border-color: Highlight; outline: 1px solid Highlight; }
  .rim-factory-icon { background: none; border: 2px solid CanvasText; border-radius: 50%; clip-path: none; }
}
</style>
<style scoped src="./wheel-rim-showroom.css"></style>
