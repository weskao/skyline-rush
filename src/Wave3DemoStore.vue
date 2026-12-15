<script setup lang="ts">
import GarageHudTab from './GarageHudTab.vue';
import CollectibleIcon from './CollectibleIcon.vue';
import GarageStatePill from './GarageStatePill.vue';
import { inject, computed, nextTick, ref, shallowRef, useId, watch } from 'vue';
import GaragePlaytestEquip from '#garage-playtest-equip';
import GarageStoreConceptArtwork from './GarageStoreConceptArtwork.vue';
import GarageWheelRims from './GarageWheelRims.vue';
import GarageDriftPreview from './GarageDriftPreview.vue';
import GarageSkinCardFace from './GarageSkinCardFace.vue';
import GarageStoreWallet from './GarageStoreWallet.vue';
import GarageStudioDetailHost from './GarageStudioDetailHost.vue';
import GarageStoreQuickDetails from './GarageStoreQuickDetails.vue';
import { useGarageShopDetail } from './garage-shop-detail.ts';
import GarageSemanticIcon from './GarageSemanticIcon.vue';
import { GARAGE_SHOP_CATEGORIES, shopCategoryIcon, shopCategoryLabel } from './garage-shop-categories.ts';
import { GARAGE_ICONS } from './garage-icon-map.ts';
import Wave3CurrencyAmount from './Wave3CurrencyAmount.vue';
import Wave3DemoShortfall from './Wave3DemoShortfall.vue';
import StoreActionButton from './StoreActionButton.vue';
import { SKIN_CATEGORIES, skinArtwork } from './garage-skin-catalog.ts';
import type { SkinId } from './garage-skin-catalog.ts';
import { DEMO_QUOTE_LIFETIME_MS, sameDemoScope } from './wave3-experience-contract.ts';
import type { DemoCurrency, DemoRedemptionQuote, ExperienceResult, ExperienceSnapshot, Wave3ExperiencePort, Wave3Status } from './wave3-experience-contract.ts';
import {
  WAVE3_DEMO_ITEMS, demoItemStatus,
  demoRedemptionState,
} from './wave3-demo-catalog.ts';
import type { DemoTrialAccess, DemoRedeemState, Wave3DemoItem } from './wave3-demo-catalog.ts';
import { demoBalance } from './wave3-demo-settlement.ts';
import { demoCurrencyLabel, demoPersistenceLabel } from './wave3-currency-view.ts';
import { demoShortfall, storeEntryFor } from './wave3-demo-store-view.ts';
import { garageStudioView } from './garage-view-state.ts';

import { presentAcquisition } from './acquisition-reveal.ts';
import { storeAcquisitionBatch } from './acquisition-demo-store.ts';

const cue = inject<(name: string) => void>('game-audio-cue', () => {});
const props = withDefaults(defineProps<{
  port: Wave3ExperiencePort;
  locale?: string;
  trialAccess?: (id: SkinId) => DemoTrialAccess | null;
  skinRevision?: number;
  active?: boolean;
  embedded?: boolean;
  initialItemId?: SkinId;
}>(), { locale: 'en', active: true });
const emit = defineEmits<{
  (event: 'preview', itemId: SkinId): void;
  (event: 'open-collection', itemId?: SkinId): void;
}>();
const tr = (en: string, zh: string) => props.locale === 'zh-TW' ? zh : en;
const currencyLabel = (currency: DemoCurrency) => demoCurrencyLabel(currency, props.locale);
const snapshot = ref<ExperienceSnapshot>(props.port.getSnapshot());
const categories = ['all', ...SKIN_CATEGORIES] as const;
type StoreCategory = (typeof categories)[number];
const filter = ref<StoreCategory>('all');
const showRims = ref(false);
const selectedId = ref<SkinId>(WAVE3_DEMO_ITEMS[0]!.id);
const confirmationId = ref<SkinId | null>(null);
const quote = shallowRef<DemoRedemptionQuote | null>(null);
const store = ref<HTMLElement | null>(null);
const { compact, detailOpen, detailPanel, openDetail, closeDetail, focusDetail, holdDetailFocus } = useGarageShopDetail(store, () => !!props.embedded);
const submitting = ref(false);
const retry = ref(false);
const confirmationButton = ref<InstanceType<typeof StoreActionButton> | null>(null);
const actionId = useId();
const statusMessage = ref<HTMLElement | null>(null);
const previewingDrift = ref(false);
const message = ref('');
let redemptionTrigger: HTMLElement | null = null;

watch(() => props.port, (port, _, onCleanup) => {
  snapshot.value = port.getSnapshot();
  cancelRedemption();
  message.value = '';
  const stop = port.subscribe(next => {
    const changedAccount = next.accountId !== snapshot.value.accountId;
    snapshot.value = next;
    const request = quote.value;
    if (changedAccount || (request && !sameDemoScope(request.scope, port.getOperationScope()))) {
      cancelRedemption();
      message.value = '';
      return;
    }
    const id = confirmationId.value;
    if (request && id && !submitting.value) {
      const state = demoRedemptionState(id, next);
      if (state === 'ready') return;
      cancelRedemption();
      message.value = feedback(state);
      void nextTick(() => {
        if (!quote.value && port === props.port && sameDemoScope(request.scope, port.getOperationScope())) {
          focusOffer(id);
        }
      });
    }
  });
  onCleanup(stop);
}, { immediate: true });
watch(() => props.active, active => {
  if (!active) { previewingDrift.value = false; showRims.value = false; closeDetail(false); }
});
watch(() => props.initialItemId, id => {
  const entry = storeEntryFor(id);
  if (entry) { showRims.value = false; filter.value = entry.category; selectItem(entry.id); void nextTick(() => focusOffer(entry.id)); }
}, { immediate: true });

const items = computed(() => WAVE3_DEMO_ITEMS.filter(item => filter.value === 'all' || item.category === filter.value));
const selected = computed(() => WAVE3_DEMO_ITEMS.find(item => item.id === selectedId.value));
const redeemStates = computed(() => new Map(WAVE3_DEMO_ITEMS.map(({ id }) => [id, demoRedemptionState(id, snapshot.value)])));
const redemptionState = (id: SkinId) => redeemStates.value.get(id) ?? 'invalid';
const redeemState = computed(() => selected.value ? redemptionState(selected.value.id) : 'invalid');
const hasActionReason = (state: DemoRedeemState) => state === 'unavailable' || state.startsWith('insufficient-demo-');
const selectedBalance = computed(() => selected.value?.currency ? demoBalance(snapshot.value, selected.value.currency) : null);
const statusFor = (id: SkinId) => {
  void props.skinRevision; // Re-render when the integration owner's trial session changes.
  return demoItemStatus(id, snapshot.value, props.trialAccess?.(id));
};
const driftPoster = computed(() => selected.value && previewingDrift.value
  ? skinArtwork(selected.value.id, import.meta.env.BASE_URL)?.src ?? '' : '');

function selectCategory(category: StoreCategory): void {
  filter.value = category;
  const first = items.value[0];
  if (first) selectItem(first.id);
}
function selectItem(id: SkinId, event?: Event): void {
  if (selectedId.value !== id) {
    selectedId.value = id;
    previewingDrift.value = false;
    message.value = '';
  }
  cancelRedemption();
  if (event) openDetail(event);
}
const shortfall = (item: Wave3DemoItem) => demoShortfall(item, snapshot.value);
function inspectPreview(item: Wave3DemoItem): void {
  emit('preview', item.id);
  previewingDrift.value = item.category === 'drift-trail';
}
function feedback(status: DemoRedeemState | Wave3Status): string {
  switch (status) {
    case 'completed': return tr('Added to Demo Collection.', '已加入試玩收藏。');
    case 'insufficient-demo-points': return tr('Not enough demo points. Finish a race or claim a demo mission.', '試玩點數不足，請完成比賽或領取試玩任務。');
    case 'insufficient-demo-coins': return tr('Not enough demo coins. Finish races or claim the daily race mission.', '試玩金幣不足，請完成競速或領取每日競速任務。');
    case 'insufficient-demo-diamonds': return tr('Not enough demo diamonds. Claim the weekly race mission.', '試玩鑽石不足，請領取每週競速任務。');
    case 'duplicate': return tr('Already demo unlocked. Your balances are unchanged.', '已試玩取得，餘額未變更。');
    case 'expired': return tr('Confirmation expired. Review the updated price.', '確認已過期，請查看更新後的售價。');
    case 'preview-only': return tr('This item can only be previewed.', '此項目僅供預覽。');
    default: return tr('Demo redemption is unavailable.', '目前無法進行試玩兌換。');
  }
}
function reviewPrice(item: Wave3DemoItem): boolean {
  if (!item.currency || item.demoPrice === null) return false;
  const current = props.port.getSnapshot();
  snapshot.value = current;
  const state = demoRedemptionState(item.id, current);
  if (state !== 'ready') {
    cancelRedemption();
    message.value = feedback(state);
    cue('action-unavailable');
    return false;
  }
  confirmationId.value = item.id;
  quote.value = { scope: props.port.getOperationScope(), expiresAt: Date.now() + DEMO_QUOTE_LIFETIME_MS,
    catalogVersion: current.catalogVersion, currency: item.currency, cost: item.demoPrice };
  return true;
}
function requestRedemption(item: Wave3DemoItem, event: MouseEvent): void {
  if (submitting.value) return;
  selectItem(item.id);
  if (!reviewPrice(item)) {
    if ((event.currentTarget as HTMLElement | null)?.closest('.demo-detail')) {
      void nextTick(() => statusMessage.value?.scrollIntoView({ block: 'nearest' }));
    }
    return;
  }
  openDetail(event);
  redemptionTrigger = event.currentTarget as HTMLElement | null;
  message.value = '';
  cue('redeem-review');
  void nextTick(() => confirmationButton.value?.focus());
}
function cancelRedemption(): void {
  confirmationId.value = null;
  quote.value = null;
  submitting.value = false;
  retry.value = false;
  redemptionTrigger = null;
}
function dismissRedemption(event?: Event): void {
  if (event instanceof KeyboardEvent && (confirmationId.value || detailOpen.value)) { event.preventDefault(); event.stopPropagation(); }
  if (submitting.value) return;
  if (!confirmationId.value) { closeDetail(); return; }
  const trigger = redemptionTrigger;
  cancelRedemption();
  cue('redeem-cancelled');
  void nextTick(() => { if (!focusDetail(trigger)) trigger?.focus(); });
}
function focusOffer(id: SkinId): void {
  if (!props.active || focusDetail()) return;
  const card = store.value?.querySelector(`[data-demo-offer="${id}"]`);
  const action = card?.querySelector<HTMLButtonElement>('.demo-item-collection:enabled, .demo-item-redeem:enabled')
    ?? card?.querySelector<HTMLButtonElement>('.demo-item-preview:enabled');
  action?.scrollIntoView({ block: 'nearest' });
  action?.focus({ preventScroll: true });
}
async function confirmRedemption(): Promise<void> {
  const id = confirmationId.value;
  const item = selected.value;
  if (!id || !item || submitting.value) return;
  if (retry.value && !reviewPrice(item)) return;
  const request = quote.value;
  if (!request) return;
  const port = props.port;
  submitting.value = true;
  message.value = '';
  let result: ExperienceResult | null;
  try {
    result = await port.redeemPreview(id, request);
  } catch {
    result = null;
  }
  if (quote.value !== request || port !== props.port) return;
  if (!sameDemoScope(request.scope, port.getOperationScope())) {
    cancelRedemption();
    return;
  }
  submitting.value = false;
  if (!result || result.status === 'unavailable') {
    message.value = feedback('unavailable');
    retry.value = true;
    cue('action-unavailable');
    await nextTick();
    confirmationButton.value?.focus({ preventScroll: true });
    return;
  }
  snapshot.value = result.snapshot;
  if (result.status === 'expired') {
    if (!reviewPrice(item)) return;
    message.value = feedback('expired');
    retry.value = false;
    cue('action-unavailable');
    await nextTick();
    confirmationButton.value?.focus({ preventScroll: true });
    return;
  }
  cancelRedemption();
  const used = { points: result.deltaDemoPoints, coins: result.deltaDemoCoins, diamonds: result.deltaDemoDiamonds }[request.currency];
  message.value = result.status === 'completed' && used
    ? `${feedback(result.status)} −${Math.abs(used).toLocaleString(props.locale)} ${currencyLabel(request.currency)}`
    : feedback(result.status);
  const batch = storeAcquisitionBatch(id, request.scope, result, port);
  if (result.status !== 'completed') cue('action-unavailable');
  await nextTick();
  if (quote.value || !props.active || !store.value || port !== props.port ||
      !sameDemoScope(request.scope, port.getOperationScope())) return;
  focusOffer(id);
  if (batch) presentAcquisition(batch);
}
</script>

<template>
  <section ref="store" class="wave3-demo-store" data-wave3-demo-store data-authority="local-demo"
    :data-shop-compact="embedded && compact ? '' : undefined" :aria-label="tr('Demo Store', '試玩商城')">
    <header class="demo-header">
      <div class="demo-title">
        <span class="demo-kicker">{{ tr('DEMO · NO PAYMENT', '試玩 · 無付款') }}</span>
        <h3>{{ tr('Demo Store', '試玩商城') }}</h3>
        <p>{{ tr('Earn demo rewards and redeem temporary cosmetic previews.',
          '取得可重設的試玩獎勵，兌換暫時外觀。') }}</p>
      </div>
      <slot name="navigation" />
      <GarageStoreWallet :snapshot="snapshot" :locale="locale" />
    </header>

    <div class="demo-showroom" :data-rim-store="showRims || undefined">
      <nav class="demo-filters" :aria-label="tr('Filter cosmetic categories', '篩選外觀類別')">
        <template v-for="category in GARAGE_SHOP_CATEGORIES" :key="category.id">
          <GarageHudTab v-if="category.kind === 'skins'" :data-shop-category="category.id" :data-demo-filter="category.id"
            :aria-pressed="!showRims && filter === category.id" :disabled="submitting"
            @click="showRims = false; selectCategory(category.id as StoreCategory)">
            <GarageSemanticIcon :icon="shopCategoryIcon(category.id)" /><span>{{ shopCategoryLabel(category.id, locale) }}</span>
          </GarageHudTab>
          <GarageHudTab v-else data-rim-open-store :data-shop-category="category.id" :aria-pressed="showRims"
            :disabled="submitting || !!confirmationId" @click="showRims = true">
            <GarageSemanticIcon :icon="shopCategoryIcon(category.id)" /><span>{{ shopCategoryLabel(category.id, locale) }}</span>
          </GarageHudTab>
        </template>
      </nav>
      <GarageWheelRims v-if="showRims" class="demo-checkout" :port="port" :locale="locale" :active="active" store />
      <GarageStudioDetailHost v-else :active="detailOpen" @dismiss="dismissRedemption">
      <div ref="detailPanel" class="demo-checkout" :role="detailOpen ? 'dialog' : undefined"
        :tabindex="detailOpen ? -1 : undefined" :aria-modal="detailOpen || undefined" :aria-label="detailOpen ? tr('Cosmetic preview', '外觀預覽') : undefined" @keydown.esc="dismissRedemption" @keydown.tab="holdDetailFocus">
        <button v-if="detailOpen" type="button" class="garage-shop-action" data-studio-close-detail :disabled="submitting"
          @click="confirmationId ? dismissRedemption() : closeDetail()">{{ tr('Back to offers', '返回商品') }}</button>
        <span class="demo-sr-only" role="status">{{ submitting ? tr('Redeeming…', '兌換中…') : '' }}</span>
        <section v-if="selected" class="demo-detail" :aria-label="tr('Cosmetic preview', '外觀預覽')">
          <div v-if="!driftPoster" class="demo-detail-art" aria-hidden="true">
            <GarageSkinCardFace :skin-id="selected.id" :locale="locale" :size="156" />
          </div>
          <div class="demo-detail-copy">
            <h4>{{ selected.name[locale === 'zh-TW' ? 'zh-TW' : 'en'] }}</h4>
            <p>
              <GarageStatePill :state="statusFor(selected.id)" :locale="locale" />
              <Wave3CurrencyAmount v-if="selected.currency && selected.demoPrice !== null && !snapshot.demoInventory.includes(selected.id)"
                class="demo-price" :currency="selected.currency" :amount="selected.demoPrice" :locale="locale" />
            </p>
            <p v-if="selected.currency && selected.currency !== 'points'" class="demo-selected-balance" role="status">
              {{ tr('Available', '可用') }}
              <Wave3CurrencyAmount :currency="selected.currency" :amount="selectedBalance ?? 0" :locale="locale" />
            </p>
          </div>
          <div v-if="hasActionReason(redeemState)" :id="actionId + '-detail'" class="demo-action-reason">
            <p v-if="redeemState === 'unavailable'" class="demo-message">{{ feedback(redeemState) }}</p>
            <Wave3DemoShortfall v-else-if="selected.currency" :currency="selected.currency" :amount="shortfall(selected)" :locale="locale" />
          </div>
          <div class="demo-actions">
            <component v-if="GaragePlaytestEquip" :is="GaragePlaytestEquip" :id="selected.id" :locale="locale" />
            <StoreActionButton v-else kind="redeem" :locale="locale" class="demo-primary garage-shop-action"
              :pending="submitting" :disabled="submitting || redeemState !== 'ready'"
              :aria-describedby="hasActionReason(redeemState) ? actionId + '-detail' : undefined"
              @click="requestRedemption(selected, $event)">{{ tr('Demo redeem', '兌換') }}</StoreActionButton>
            <button type="button" class="garage-shop-action" :disabled="submitting" @click="inspectPreview(selected)"><CollectibleIcon name="inspect" />{{ tr('Inspect preview', '檢視預覽') }}</button>
            <button type="button" class="garage-shop-action" :disabled="submitting" @click="emit('open-collection')"><GarageSemanticIcon :icon="GARAGE_ICONS['shop:open-collection']" />{{ tr('Demo Collection', '試玩收藏') }}</button>
          </div>
          <GarageDriftPreview v-if="active && driftPoster" :key="garageStudioView.car" :skin="selected.id"
            :locale="locale" :label="selected.name[locale === 'zh-TW' ? 'zh-TW' : 'en']" :poster="driftPoster" />
        </section>

        <section v-if="confirmationId && quote" class="demo-confirm" role="group"
          :aria-label="tr('Confirm demo redemption', '確認試玩兌換')" :aria-busy="submitting">
          <p v-if="selected">
            {{ selected.name[locale === 'zh-TW' ? 'zh-TW' : 'en'] }} ·
            <Wave3CurrencyAmount class="demo-price" :currency="quote.currency" :amount="quote.cost" :locale="locale" />
          </p>
          <p>{{ tr('Available', '可用') }}
            <Wave3CurrencyAmount :currency="quote.currency" :amount="demoBalance(snapshot, quote.currency)" :locale="locale" />
            · {{ tr('Remaining', '兌換後') }}
            <Wave3CurrencyAmount :currency="quote.currency" :amount="Math.max(0, demoBalance(snapshot, quote.currency) - quote.cost)" :locale="locale" />
          </p>
          <div class="demo-actions">
            <StoreActionButton ref="confirmationButton" kind="redeem" :locale="locale" class="demo-primary garage-shop-action"
              :pending="submitting" :disabled="submitting" @click="confirmRedemption">
              {{ retry ? tr('Retry redemption', '重試兌換') : tr('Confirm demo redeem', '確認兌換') }}
            </StoreActionButton>
            <button type="button" class="garage-shop-action" :disabled="submitting" @click="dismissRedemption"><CollectibleIcon name="close" />{{ tr('Cancel', '取消') }}</button>
          </div>
          <p v-if="submitting" class="demo-message">{{ tr('Redeeming…', '兌換中…') }}</p>
          <p v-else-if="message" class="demo-message" role="status">{{ message }}</p>
        </section>
        <p v-if="snapshot.persistence === 'memory-only'" class="demo-message" role="status">
          {{ tr('This device could not save this session’s progress.', '此裝置未能儲存本次進度。') }}
        </p>
        <p v-if="!confirmationId" ref="statusMessage" class="demo-message" role="status" aria-live="polite">{{ message }}</p>
      </div>
      </GarageStudioDetailHost>
      <div v-if="!showRims" class="demo-catalog" :data-studio-category-label="shopCategoryLabel(filter, locale)">
        <div v-for="item in items" :key="item.id" class="demo-item" :data-demo-offer="item.id">
          <button type="button" class="demo-item-preview" :data-demo-id="item.id" :data-demo-status="statusFor(item.id)"
            :aria-pressed="selectedId === item.id" :disabled="submitting" @click="selectItem(item.id, $event)">
            <GarageSkinCardFace :skin-id="item.id" :locale="locale" />
            <GarageStatePill class="demo-state" :state="statusFor(item.id)" :locale="locale" />
            <small v-if="item.currency && item.demoPrice !== null && !snapshot.demoInventory.includes(item.id)">
              <Wave3CurrencyAmount class="demo-price" :currency="item.currency" :amount="item.demoPrice" :locale="locale" />
            </small>
          </button>
          <template v-if="item.currency && item.demoPrice !== null && !snapshot.demoInventory.includes(item.id)">
            <div v-if="hasActionReason(redemptionState(item.id))" :id="actionId + '-' + item.id">
              <p v-if="redemptionState(item.id) === 'unavailable'" class="demo-message">{{ feedback('unavailable') }}</p>
              <Wave3DemoShortfall v-else :currency="item.currency" :amount="shortfall(item)" :locale="locale" />
            </div>
            <StoreActionButton kind="redeem" :locale="locale" class="demo-item-redeem garage-shop-action" :item="item.name[locale === 'zh-TW' ? 'zh-TW' : 'en']"
              :pending="submitting" :disabled="submitting || redemptionState(item.id) !== 'ready'"
              :aria-describedby="hasActionReason(redemptionState(item.id)) ? actionId + '-' + item.id : undefined"
              @click="requestRedemption(item, $event)" />
          </template>
          <button v-else-if="snapshot.demoInventory.includes(item.id)" type="button"
            class="demo-item-collection garage-shop-action" :disabled="submitting" @click="emit('open-collection', item.id)">
            <GarageSemanticIcon :icon="GARAGE_ICONS['shop:open-collection']" />{{ tr('View in collection', '前往收藏') }}
          </button>
        </div>
      </div>
    </div>

    <GarageStoreQuickDetails v-if="selected && !showRims" :item="selected" :locale="locale" :owned="snapshot.demoInventory.includes(selected.id)" @open="openDetail" />
    <p class="demo-disclaimer">{{ demoPersistenceLabel(snapshot.persistence, locale) }} · {{ tr('Resettable', '可重設') }}</p>
    <GarageStoreConceptArtwork v-if="!embedded" :locale="locale" />
  </section>
</template>

<style scoped src="./wave3-demo-store.css"></style>
