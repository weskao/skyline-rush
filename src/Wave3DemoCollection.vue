<script setup lang="ts">
import GarageHudTab from './GarageHudTab.vue';
import CollectibleIcon from './CollectibleIcon.vue';
import GarageStatePill from './GarageStatePill.vue';
import { trialEndsLabel } from './garage-state-pill.ts';
import GarageSemanticIcon from './GarageSemanticIcon.vue';
import { GARAGE_ICONS } from './garage-icon-map.ts';
import { computed, nextTick, ref, watch } from 'vue';
import GarageArtworkImage from './GarageArtworkImage.vue';
import GarageSkinCardFace from './GarageSkinCardFace.vue';
import { wave3DemoArtUrl } from './wave3-demo-art.ts';
import type { SkinId } from './garage-skin-catalog.ts';
import type { ExperienceSnapshot, Wave3ExperiencePort } from './wave3-experience-contract.ts';
import {
  WAVE3_DEMO_ITEMS, canEquipDemoPreview, demoItemStatus, demoItemStatusText,
} from './wave3-demo-catalog.ts';
import type { DemoItemStatus, DemoTrialAccess } from './wave3-demo-catalog.ts';

const props = withDefaults(defineProps<{
  port: Wave3ExperiencePort;
  locale?: string;
  trialAccess?: (id: SkinId) => DemoTrialAccess | null;
  skinRevision?: number;
  initialItemId?: SkinId;
}>(), { locale: 'en' });
const emit = defineEmits<{
  (event: 'preview', itemId: SkinId): void;
  (event: 'equipped-preview', itemId: SkinId): void;
  (event: 'open-store', itemId?: SkinId): void;
  (event: 'return-to-race'): void;
}>();

const tr = (en: string, zh: string) => props.locale === 'zh-TW' ? zh : en;
const snapshot = ref<ExperienceSnapshot>(props.port.getSnapshot());
const filter = ref<'all' | DemoItemStatus>('all');
const filters = ['all', 'demo-unlocked', 'trial', 'locked', 'preview-only'] as const;
const filterIcon = { all: 'collection', 'demo-unlocked': 'unlocked', trial: 'pending', locked: 'locked', 'preview-only': 'inspect' };
const selectedId = ref<SkinId | null>(null);
const collection = ref<HTMLElement | null>(null);
const message = ref('');

watch(() => props.port, (port, _, onCleanup) => {
  snapshot.value = port.getSnapshot();
  const initial = props.initialItemId;
  selectedId.value = initial && canEquipDemoPreview(initial, snapshot.value) ? initial : null;
  filter.value = selectedId.value ? 'demo-unlocked' : 'all';
  if (selectedId.value) void nextTick(() => {
    collection.value?.querySelector<HTMLButtonElement>('[aria-pressed="true"][data-demo-id]')?.focus();
  });
  message.value = '';
  const stop = port.subscribe(next => {
    if (next.accountId !== snapshot.value.accountId) {
      selectedId.value = null;
      message.value = '';
    }
    snapshot.value = next;
  });
  onCleanup(stop);
}, { immediate: true });

const statusFor = (id: SkinId): DemoItemStatus => {
  void props.skinRevision; // Integration owner passes this reactive revision for trial expiry.
  return demoItemStatus(id, snapshot.value, props.trialAccess?.(id));
};
const emptyArt = wave3DemoArtUrl('demo-collection-empty');
const items = computed(() => WAVE3_DEMO_ITEMS.filter(item =>
  filter.value === 'all' || statusFor(item.id) === filter.value));
const selected = computed(() => WAVE3_DEMO_ITEMS.find(item => item.id === selectedId.value));
const trialEnds = computed(() => {
  const id = selected.value?.id;
  return id && statusFor(id) === 'trial' ? trialEndsLabel(props.trialAccess?.(id)?.expiresAt, props.locale) : null;
});
const equipped = computed(() => snapshot.value.equippedPreview &&
  canEquipDemoPreview(snapshot.value.equippedPreview, snapshot.value)
    ? snapshot.value.equippedPreview : null);
const unlockedCount = computed(() => WAVE3_DEMO_ITEMS.filter(item =>
  canEquipDemoPreview(item.id, snapshot.value)).length);
const filterLabel = (status: 'all' | DemoItemStatus) =>
  status === 'all' ? tr('All', '全部') : demoItemStatusText(status, props.locale);

function selectItem(id: SkinId): void {
  selectedId.value = id;
  message.value = '';
}
async function equipSelected(): Promise<void> {
  const id = selectedId.value;
  if (!id || !canEquipDemoPreview(id, props.port.getSnapshot())) {
    message.value = tr('Only active demo-unlocked items can be equipped here. Garage trials remain separate.',
      '僅能裝備目前已試玩取得的外觀；車庫試用功能另行管理。');
    return;
  }
  const currentAccount = snapshot.value.accountId;
  if (props.port.getSnapshot().accountId !== currentAccount) {
    selectedId.value = null;
    message.value = tr('Account changed. Select an item again.', '帳號已切換，請重新選取。');
    return;
  }
  const result = await props.port.equipPreview(id, props.port.getOperationScope());
  snapshot.value = result.snapshot;
  if (result.status === 'completed') {
    message.value = tr('Demo preview equipped. Return to racing to see it in action.',
      '已切換試玩裝備。返回比賽即可查看效果。');
    emit('equipped-preview', id);
  } else {
    message.value = result.status === 'duplicate'
      ? tr('Already selected for demo.', '已選取此試玩外觀。')
      : tr('Demo equip unavailable. Existing equipment is unchanged.', '無法裝備試玩外觀，既有裝備未變更。');
  }
}
function closePreview(): void {
  selectedId.value = null;
  message.value = '';
}
</script>

<template>
  <section ref="collection" class="wave3-demo-collection" data-wave3-demo-collection
    :aria-label="tr('Demo Collection', '試玩收藏')" @keydown.esc.stop="closePreview">
    <header class="collection-head">
      <div>
        <span class="collection-kicker">{{ tr('TEMPORARY COSMETIC PREVIEWS', '試玩外觀') }}</span>
        <h3>{{ tr('Demo Collection', '試玩收藏') }}</h3>
        <p>{{ tr('Demo unlocks are disposable and never permanent ownership.',
          '試玩取得的外觀可重設，並非永久擁有權。') }}</p>
      </div>
      <div class="collection-count" role="status" aria-live="polite">
        <strong>{{ unlockedCount }}</strong>
        <span>{{ tr('Demo unlocked', '試玩取得') }}</span>
      </div>
    </header>

    <p v-if="unlockedCount === 0" class="collection-empty" role="status">
      <span class="collection-empty-art" data-wave3-demo-art="demo-collection-empty" aria-hidden="true">
        <GarageArtworkImage :src="emptyArt"
          :size="96" image-id="demo-collection-empty" alt="" fallback-text="" />
        <span class="collection-empty-scan" aria-hidden="true"></span>
      </span>
      <span>{{ tr('Your Demo Collection is empty. Browse cosmetics and earn demo points in races to try an unlock.',
        '目前沒有試玩收藏。可瀏覽外觀，並透過比賽取得試玩點數後兌換。') }}</span>
      <button type="button" @click="emit('open-store')"><GarageSemanticIcon :icon="GARAGE_ICONS['collection:open-store']" />{{ tr('Open Demo Store', '開啟試玩商城') }}</button>
    </p>

    <nav class="collection-filters" :aria-label="tr('Filter collection statuses', '篩選收藏狀態')">
      <GarageHudTab v-for="state in filters" :key="state"
        :aria-pressed="filter === state" @click="filter = state; closePreview()">
        <CollectibleIcon :name="filterIcon[state]" /><span class="collection-filter-label">{{ filterLabel(state) }}</span>
      </GarageHudTab>
    </nav>

    <p v-if="items.length === 0" class="collection-empty" role="status">
      {{ tr('No cosmetics match this filter.', '沒有符合此篩選的外觀。') }}
    </p>
    <div v-else class="collection-grid">
      <button v-for="item in items" :key="item.id" type="button" class="collection-item"
        :data-demo-id="item.id" :data-demo-status="statusFor(item.id)"
        :aria-pressed="selectedId === item.id" @click="selectItem(item.id)">
        <GarageSkinCardFace :skin-id="item.id" :locale="locale" />
        <span class="collection-item-status">
          <GarageStatePill class="collection-state" :state="statusFor(item.id)" :locale="locale" />
          <GarageStatePill v-if="equipped === item.id" class="collection-equipped" state="equipped" :locale="locale" />
        </span>
      </button>
    </div>

    <section v-if="selected" class="collection-detail" :aria-label="tr('Selected cosmetic', '選取的外觀')">
      <h4>{{ selected.name[locale === 'zh-TW' ? 'zh-TW' : 'en'] }}</h4>
      <p><GarageStatePill :state="statusFor(selected.id)" :locale="locale" /></p>
      <p v-if="trialEnds" class="collection-trial-ends"><time :datetime="trialEnds.datetime">{{ trialEnds.text }}</time></p>
      <p v-if="statusFor(selected.id) === 'trial'">
        {{ tr('Trial access belongs to Garage. Preview here; this demo collection does not grant trial entitlements.',
          '試用資格由車庫管理；此處僅預覽，不會額外發放試用權限。') }}
      </p>
      <div class="collection-actions">
        <button type="button" @click="emit('preview', selected.id)"><CollectibleIcon name="inspect" />{{ tr('Inspect preview', '檢視預覽') }}</button>
        <button type="button" :disabled="!canEquipDemoPreview(selected.id, snapshot) || equipped === selected.id"
          @click="equipSelected"><CollectibleIcon :name="equipped === selected.id ? 'check' : 'tools'" />{{ equipped === selected.id ? tr('Demo equipped', '試玩已裝備') : tr('Equip demo preview', '裝備試玩外觀') }}</button>
        <button v-if="statusFor(selected.id) !== 'demo-unlocked'" type="button" data-collection-open-in-store
          @click="emit('open-store', selected.id)"><GarageSemanticIcon :icon="GARAGE_ICONS['collection:open-store']" />{{ tr('View in Trial Shop', '在試玩商城查看') }}</button>
        <button type="button" @click="closePreview"><CollectibleIcon name="close" />{{ tr('Close preview', '關閉預覽') }}</button>
      </div>
      <p class="collection-message" role="status" aria-live="polite">{{ message }}</p>
    </section>

    <div class="collection-actions collection-footer">
      <button type="button" @click="emit('open-store')"><GarageSemanticIcon :icon="GARAGE_ICONS['collection:open-store']" />{{ tr('Browse Demo Store', '瀏覽試玩商城') }}</button>
      <button type="button" @click="emit('return-to-race')"><CollectibleIcon name="track" />{{ tr('Return to racing', '返回比賽') }}</button>
    </div>
    <p class="collection-disclaimer">{{ tr('Only this device · No payment · No Cloud Save grants · Guest-friendly',
      '僅限此裝置 · 無付款 · 不授予雲端收藏 · 訪客可用') }}</p>
  </section>
</template>

<style scoped>
.wave3-demo-collection { box-sizing: border-box; min-width: 0; container-type: inline-size; padding: 14px; border: 1px solid var(--garage-surface-edge);
  border-radius: 16px 6px 16px 6px; background: var(--garage-surface-panel); box-shadow: var(--garage-surface-glow); color: #eaf5ff; }
.collection-head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 12px; }
.collection-head > div:first-child { flex: 1 1 200px; min-width: 0; }
.collection-kicker { display: inline-flex; align-items: center; gap: 7px; color: #a9e7f3; font-size: 11px; font-weight: 800; letter-spacing: .08em; }
.collection-kicker::before { content: ''; inline-size: 4px; block-size: 14px; flex: none; border-radius: 1px;
  background: var(--garage-action); transform: skewX(-18deg); box-shadow: 0 0 6px #ff824880; }
.collection-head h3 { margin: 6px 0; font-size: clamp(18px, 2vw, 24px); }
.collection-head p, .collection-disclaimer { margin: 0; font-size: 12px; line-height: 1.6; color: #bfd6ed; }
.collection-count { min-width: 110px; padding: 10px; display: flex; flex-direction: column; text-align: center;
  border: 1px solid #41cfc5; border-radius: 4px 12px 4px 12px; background: #0b2a30; }
.collection-count strong { font-variant-numeric: tabular-nums; font-size: 26px; }
.collection-count span { color: #a0f6dc; font-size: 11px; }
.collection-filters, .collection-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.collection-filters { display: grid; margin: 14px 0; grid-template-columns: repeat(auto-fit, minmax(min(100%, 96px), 1fr)); }
button { box-sizing: border-box; min-height: 44px; cursor: pointer; touch-action: manipulation; color: inherit; }
.collection-actions button, .collection-empty button { border: 1px solid var(--garage-surface-edge);
  border-radius: 4px 10px 4px 10px; background: #0f2130; padding: 9px 12px; }
.collection-filters button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-width: 0; }
button:not(.garage-hud-tab):focus-visible { outline: 3px solid #9ef3ff; outline-offset: 2px; }
button:disabled { cursor: not-allowed; opacity: .55; }
/* Fit rows to the collection pane, rather than stretching four cards across any display. */
.collection-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 205px), 1fr)); gap: 8px; }
.collection-item {
  min-width: 0; display: grid; grid-template-columns: 60px minmax(0, 1fr);
  grid-template-areas: 'art name' 'art status'; align-items: center; column-gap: 9px; row-gap: 4px; padding: 7px 8px;
  text-align: start; background: radial-gradient(ellipse at 50% 18%, #6de6f41c, transparent 62%), var(--garage-surface-card);
  border: 1px solid var(--garage-surface-edge); border-radius: 4px 14px 4px 14px;
}
.collection-item :deep(.garage-vfx-art) {
  grid-area: art; width: 60px; height: 60px; padding: 4px;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr); place-items: center; overflow: hidden;
  border: 1px solid #2f5a7099; border-radius: 4px 10px 4px 10px;
}
.collection-item :deep(.garage-vfx-art .artwork-img) { place-self: center; object-position: center; }
.collection-item :deep(.garage-skin-card-name) { grid-area: name; align-self: end; min-width: 0; padding: 0; font-size: 13px; }
.collection-item-status { grid-area: status; display: flex; flex-wrap: wrap; align-self: start; gap: 4px; min-width: 0; }
@container (width < 440px) {
  .collection-filters button { --tab-slant: 6px; flex-direction: column; gap: 2px; padding: 4px 6px; }
  .collection-filter-label { overflow-wrap: normal; }
  .collection-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .collection-item {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: 'art' 'name' 'status'; justify-items: center; align-content: start; text-align: center;
  }
  .collection-item-status { justify-content: center; }
}
.collection-item[aria-pressed="true"] { border-color: var(--garage-select-edge); box-shadow: 0 0 0 1px #6de6f499, 0 0 14px #6de6f44d; }
.collection-empty { margin: 14px 0; padding: 12px; background: #0f2130; border-radius: 10px;
  display: flex; flex-wrap: wrap; align-items: center; gap: 10px; font-size: 12px; line-height: 1.6; }
.collection-detail { margin-top: 12px; padding: 13px; border: 1px solid var(--garage-surface-edge);
  border-radius: 4px 12px 4px 12px; background: var(--garage-surface-card); }
.collection-detail h4 { margin: 0 0 7px; }
.collection-detail p { margin: 4px 0 10px; font-size: 12px; line-height: 1.5; }
.collection-trial-ends { color: var(--garage-state-trial-ink); font-weight: 700; }
.collection-footer { margin-top: 14px; }
.collection-message { min-height: 1.5em; margin: 12px 0 5px; color: #ffe0a9; font-size: 12px; }
.collection-empty-art { position: relative; isolation: isolate; display: grid; place-items: center;
  width: 112px; height: 112px; flex: 0 0 112px; overflow: hidden; border-radius: 12px;
  background: radial-gradient(ellipse at 50% 60%, #2ba5d120, transparent 70%); }
.collection-empty-art :deep(.artwork-img) { width: 96px; height: 96px; object-fit: contain; }
.collection-empty-art :deep(.artwork-fallback) { box-sizing: border-box; width: 96px; height: 96px;
  border: 1px dashed #68cce080; border-radius: 50%;
  background: radial-gradient(circle, #42b7dc30 0%, #19375360 65%, transparent 70%); }
.collection-empty-scan { position: absolute; inset: 8px; pointer-events: none; border-radius: 10px;
  background: linear-gradient(180deg, transparent 30%, #c4ffff08 44%, #7dffff88 50%, #c4ffff08 56%, transparent 70%);
  mix-blend-mode: screen; animation: wave3-collection-scan 4.8s ease-in-out infinite; }
@keyframes wave3-collection-scan {
  0%, 12% { transform: translateY(-110%); opacity: 0; }
  18% { opacity: .9; }
  65% { transform: translateY(110%); opacity: .9; }
  68%, 100% { transform: translateY(110%); opacity: 0; }
}
:global(body[data-vfx-enabled="false"] .collection-empty-scan),
:global(body[data-vfx-quality="low"] .collection-empty-scan),
:global(body.vfx-comfort .collection-empty-scan) { display: none; }
@media (max-width: 440px) { .wave3-demo-collection { padding: 9px; } }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { scroll-behavior: auto !important; transition: none !important; animation: none !important; } }
</style>
