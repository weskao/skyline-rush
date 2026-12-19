<script setup lang="ts">
import { computed, inject, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';
import MotorsportArtIcon from './MotorsportArtIcon.vue';
import GarageEquipButton from './GarageEquipButton.vue';
import CollectibleIcon from './CollectibleIcon.vue';
import Wave3CurrencyAmount from './Wave3CurrencyAmount.vue';
import { garagePlaytestStorage } from '#garage-playtest-storage';
import { t } from './i18n.ts';
import { hasTrial } from './car-catalog.ts';
import { garageCars, garageStudioView } from './garage-view-state.ts';
import { clearWheelRimPreview, previewWheelRim } from './wheel-rim-preference.ts';
import { garageWheelCloseup } from './garage-wheel-closeup.ts';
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
const pending = ref(false);
const selection = ref<WheelRimPick | null>(null);
const picked = computed(() => selection.value ?? equipped.value);
const offer = computed(() => wheelRim(picked.value));
const equippedName = computed(() => wheelRim(equipped.value)?.name[lang.value] ?? tr('Factory', '原廠'));
const pickedName = computed(() => offer.value?.name[lang.value] ?? tr('Factory', '原廠'));
const applied = computed(() => picked.value === equipped.value);
const pickedState = computed(() => applied.value ? tr('Applied', '已套用') : tr('Preview only', '僅預覽'));
const choices = computed(() => [
  { id: 'factory' as const, name: tr('Factory', '原廠'), rim: null },
  ...WHEEL_RIMS.map(rim => ({ id: rim.id, name: rim.name[lang.value], rim })),
]);
const owns = (id: WheelRimPick) => snapshot.value.demoInventory.includes(id);
const canApply = (id: WheelRimPick) => garagePlaytestStorage || id === 'factory' || owns(id);
const message = ref('');
const quote = shallowRef<(DemoRedemptionQuote & { item: WheelRimPick }) | null>(null);
const carLocked = computed(() => garageCars.access[car.value] === 'locked');
const showEquip = (id: WheelRimPick) => id !== equipped.value && canApply(id) && !carLocked.value;
const panel = ref<HTMLElement>();
const action = ref<InstanceType<typeof GarageEquipButton>>();
const confirm = ref<InstanceType<typeof GarageEquipButton>>();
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
watch(() => props.active, close, { flush: 'sync' });
watch(() => garageStudioView.page, () => {
  // Garage and Inspect are two views of the same car. Keep its live rim preview.
  if (selection.value === equipped.value) { close(); return; }
  quote.value = null;
  message.value = '';
}, { flush: 'sync' });
watch(car, target => {
  if (props.store) return close();
  quote.value = null;
  message.value = '';
  if (selection.value !== null) previewWheelRim(target, selection.value);
}, { flush: 'sync' });

function select(style: WheelRimPick) {
  if (style === equipped.value) { void endPreview(); return; }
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
      (panel.value?.querySelector<HTMLButtonElement>(`[data-rim-apply="${request.item}"]`) ?? action.value)?.focus();
    }
  }
}
async function apply(style: WheelRimPick) {
  const target = car.value;
  const requestScope = props.port.getOperationScope();
  if (pending.value || quote.value || !showEquip(style)) return;
  pending.value = true;
  try {
    const result = await props.port.equipWheelRim?.(target, style, requestScope);
    if (!props.active || target !== car.value || !sameDemoScope(requestScope, props.port.getOperationScope())) return;
    if (result?.status === 'completed' || result?.status === 'duplicate') {
      if (props.store) close();
      else {
        selection.value = style;
        clearWheelRimPreview();
      }
      message.value = tr('Applied. This car will use it in races.', '已套用。這台車比賽時會使用此輪框。');
      cue('equip-confirmed');
      await nextTick();
      panel.value?.querySelector<HTMLButtonElement>('[data-rim-style][aria-pressed="true"]')?.focus({ preventScroll: true });
    } else message.value = tr('Could not apply. Try again.', '無法套用，請重試。');
  } catch {
    if (props.active && target === car.value) message.value = tr('Could not apply. Try again.', '無法套用，請重試。');
  } finally { pending.value = false; }
}
async function endPreview() {
  close();
  await nextTick();
  panel.value?.querySelector<HTMLButtonElement>('[data-rim-style][aria-pressed="true"]')?.focus();
}
function dismiss(event: KeyboardEvent) {
  if (pending.value || event.defaultPrevented || (!quote.value && selection.value === null)) return;
  event.preventDefault();
  event.stopPropagation();
  if (quote.value) cancel();
  else void endPreview();
}
function cancel() {
  if (pending.value) return;
  quote.value = null;
  void nextTick(() => action.value?.focus());
}
const art = (file: string) => `${import.meta.env.BASE_URL}feature-assets/wheel-rims/${file}.webp`;
</script>

<template>
  <section ref="panel" class="wheel-shop" :data-rim-panel="store ? 'store' : 'garage'">
    <Teleport v-if="!store && active && garageWheelCloseup" to="#garage-preview">
      <div class="rim-live-caption" data-rim-live-status aria-hidden="true">
        <strong>{{ pickedName }}</strong>
        <small class="rim-card-state" :data-state="applied ? 'equipped' : 'preview'">{{ pickedState }}</small>
      </div>
    </Teleport>
    <div class="wheel-shop-content" @keydown.esc="dismiss">
      <header class="rim-pit-rail">
        <div v-if="store" class="rim-pit-identity">
          <span class="rim-pit-label">{{ tr('Wheel collection', '輪框展區') }}</span>
          <strong>{{ t('car.' + car, undefined, locale) }}</strong>
        </div>
        <h3 v-else class="rim-studio-title">
          <MotorsportArtIcon name="wheel" :size="22" fallback="◉" />
          {{ tr('Wheel Rims', '輪框') }}
        </h3>
        <Wave3CurrencyAmount v-if="!garagePlaytestStorage" currency="coins" :amount="coins" :locale="locale" />
      </header>
      <p>{{ tr('Tap a rim to preview. Equip to apply.', '點輪框預覽，按裝備才套用。') }}</p>
      <p v-if="store && garagePlaytestStorage">{{ tr('Test any rim. Picks reset on reload.', '可試用任一輪框，重新載入後重設。') }}</p>
      <p v-else-if="store">{{ tr('Buy once with Demo Coins. Apply separately to each car. No real-money payment.', '使用試玩金幣購買一次，每台車可各自套用。不涉及真實貨幣付款。') }}</p>
      <div class="rim-detail" :data-rim-accent="picked" aria-live="polite">
        <div class="rim-detail-heading">
          <strong>{{ offer?.name[lang] ?? tr('Factory', '原廠') }}</strong>
          <small class="rim-card-state" data-rim-current-state :data-state="picked === equipped ? 'equipped' : 'preview'">
            {{ picked === equipped ? tr('Applied', '已套用') : tr('Preview only', '僅預覽') }}
          </small>
        </div>
        <div class="rim-detail-specs">
          <div class="rim-finish" data-rim-finish>
            <span>{{ tr('Finish', '金屬表面') }}</span>
            <strong>{{ offer?.finish[lang] ?? tr('Original finish', '原廠表面') }}</strong>
          </div>
          <div class="rim-finish" data-rim-installed>
            <span>{{ tr('On this car', '目前裝備') }}</span>
            <strong>{{ equippedName }}</strong>
          </div>
        </div>
      </div>
      <div class="rim-options" role="group" :aria-label="tr('Preview wheel rims', '預覽輪框')">
        <div v-for="(choice, index) in choices" :key="choice.id" class="rim-option" :data-rim-accent="choice.id">
          <button type="button" class="rim-card"
            :data-rim-style="choice.id" :aria-pressed="picked === choice.id" :disabled="pending" @click="select(choice.id)">
            <span class="rim-card-code" aria-hidden="true">{{ String(index).padStart(2, '0') }}</span>
            <span class="rim-card-art">
              <img v-if="choice.rim" :src="art(choice.rim.file)" width="72" height="72" alt="" :loading="store ? 'eager' : 'lazy'" draggable="false">
              <span v-else class="rim-factory-icon" aria-hidden="true"></span>
            </span>
            <span class="rim-card-name">{{ choice.name }}</span>
            <span class="rim-card-meta" :class="{ 'rim-card-meta-hidden': showEquip(choice.id) }">
              <small v-if="equipped === choice.id" class="rim-card-state" data-state="equipped">{{ tr('Applied', '已套用') }}</small>
              <small v-else-if="carLocked && canApply(choice.id)" class="rim-card-state">{{ tr('Car locked', '車輛未解鎖') }}</small>
              <small v-else-if="!store && picked === choice.id && canApply(choice.id)" class="rim-card-state" data-state="preview">{{ t('car.previewing', undefined, locale) }}</small>
              <small v-else-if="owns(choice.id)" class="rim-card-state" data-state="owned">{{ tr('Purchased', '已購買') }}</small>
              <Wave3CurrencyAmount v-else-if="choice.rim && !garagePlaytestStorage" currency="coins" :amount="choice.rim.cost" :locale="locale" />
              <small v-else-if="store">{{ tr('Available', '可套用') }}</small>
            </span>
          </button>
          <div v-if="showEquip(choice.id)" class="rim-card-equip">
            <GarageEquipButton tone="preview" :data-rim-apply="choice.id" :disabled="pending || Boolean(quote)"
              :aria-label="tr('Equip', '裝備') + ': ' + choice.name" @click="apply(choice.id)">
              <CollectibleIcon name="tools" />{{ tr('Equip', '裝備') }}
            </GarageEquipButton>
          </div>
        </div>
      </div>
      <div v-if="quote" class="rim-actions" role="group" :aria-label="tr('Confirm wheel rim purchase', '確認購買輪框')">
        <p>{{ tr('Balance after purchase:', '購買後剩餘：') }}
          <Wave3CurrencyAmount currency="coins" :amount="Math.max(0, coins - quote.cost)" :locale="locale" />
        </p>
        <GarageEquipButton ref="confirm" compact tone="purchase" data-rim-confirm :disabled="pending" @click="buy">{{ tr('Confirm purchase', '確認購買') }}</GarageEquipButton>
        <GarageEquipButton compact tone="secondary" :disabled="pending" @click="cancel">{{ tr('Cancel', '取消') }}</GarageEquipButton>
      </div>
      <div v-else-if="!canApply(picked) || carLocked" class="rim-actions">
        <GarageEquipButton v-if="offer && !canApply(picked)" ref="action" compact tone="purchase" data-rim-review
          :disabled="pending || coins < offer.cost" @click="review">
          {{ tr('Buy rim', '購買輪框') }} · <Wave3CurrencyAmount currency="coins" :amount="offer.cost" :locale="locale" />
        </GarageEquipButton>
        <p v-if="canApply(picked) && carLocked">{{ hasTrial(car) && garageCars.trials[car] === undefined
          ? tr('Unlock this car or start its test drive to apply.', '解鎖或開始試駕後即可套用。')
          : tr('Unlock this car to apply.', '解鎖車輛後即可套用。') }}</p>
        <p v-else-if="offer && !canApply(picked) && coins < offer.cost">{{ tr('Demo Coins needed:', '尚缺試玩金幣：') }}
          <Wave3CurrencyAmount currency="coins" :amount="offer.cost - coins" :locale="locale" />
        </p>
      </div>
      <p v-if="message" class="rim-result" role="status">{{ message }}</p>
    </div>
  </section>
</template>

<style scoped src="./wheel-rim-showroom.css"></style>
