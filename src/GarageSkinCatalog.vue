<script setup lang="ts">
import GarageHudTab from './GarageHudTab.vue';
import CollectibleIcon from './CollectibleIcon.vue';
import GarageSemanticIcon from './GarageSemanticIcon.vue';
import { GARAGE_ICONS } from './garage-icon-map.ts';
import { computed, inject, nextTick, ref, watch } from 'vue';
import GarageArtworkImage from './GarageArtworkImage.vue';
import GarageBadgeShowcase from './GarageBadgeShowcase.vue';
import { GARAGE_SKINS, SKIN_CATEGORIES, skinAccentHue, skinArtwork } from './garage-skin-catalog.ts';
import GarageSkinCardFace from './GarageSkinCardFace.vue';
import { garageSkinState, garageSkinEntry, selectGarageSkin, equipGarageSkin, selectedGarageSkins, currentGarageSkins } from './garage-skin-runtime.ts';
import GarageDriftPreview from './GarageDriftPreview.vue';
import GaragePreviewTier from './GaragePreviewTier.vue';
import type { SkinCategory, SkinId } from './garage-skin-catalog.ts';
import { garageEffectFocus, garageStudioView } from './garage-view-state.ts';
import { GARAGE_RELEASE_MODE } from '#garage-release-config';

const cue = inject<(name: string) => void>('game-audio-cue', () => {});
const props = defineProps<{ locale: string; active?: boolean }>();
const driftPreview = ref<HTMLElement>();
const showingDrift = ref(false);
// Trial terms sit behind the info button so the category bar can lead the panel.
const termsOpen = ref(false);
watch(() => props.active, active => { if (!active) showingDrift.value = false; });

const categoryNames: Record<SkinCategory, { en: string; 'zh-TW': string }> = {
  thruster: { en: 'Thruster', 'zh-TW': '推進器' },
  airflow: { en: 'Airflow', 'zh-TW': '氣流' },
  'nitro-trail': { en: 'NITRO trail', 'zh-TW': '氮氣尾跡' },
  'launch-flare': { en: 'Launch flare', 'zh-TW': '起跑閃焰' },
  'drift-trail': { en: 'Drift trails', 'zh-TW': '甩尾痕跡' },
};
const displayCategories: readonly SkinCategory[] = ['drift-trail', ...SKIN_CATEGORIES.filter(category => category !== 'drift-trail')];
const entries = GARAGE_SKINS.map(skin => ({ ...skin, artwork: skinArtwork(skin.id, import.meta.env.BASE_URL)! }));
// This live selection strip uses the same artwork and session as the actual 3D Garage preview.
// A preview is never treated as ownership or a permanent equipment grant.
const liveLoadout = computed(() => {
  void garageSkinState.revision;
  const equipped = currentGarageSkins();
  const previewed = selectedGarageSkins();
  return SKIN_CATEGORIES.map(category => {
    const entry = entries.find(skin => skin.id === previewed[category])!;
    return {
      category, id: entry.id, name: entry.name, artwork: entry.artwork,
      equipped: equipped[category], owned: garageSkinEntry(entry.id)?.owned === true,
    };
  });
});
const skinLabel = (id: SkinId, locale: string): string => GARAGE_SKINS.find(s => s.id === id)!.name[locale === 'zh-TW' ? 'zh-TW' : 'en'];
const activeDrift = computed(() => liveLoadout.value.find(item => item.category === 'drift-trail')!);
function previewSkin(id: SkinId, category: SkinCategory) {
  selectGarageSkin(id);
  garageEffectFocus.value = category;
  showingDrift.value = category === 'drift-trail';
  if (showingDrift.value) void nextTick(() => driftPreview.value?.scrollIntoView({ block: 'nearest' }));
}
const view = (id: SkinId) => { void garageSkinState.revision; return garageSkinEntry(id); };
// Scope jumps to the catalog, leaving the showroom, tab rail and outer viewport fixed.
function jumpToCategory(category: SkinCategory, event: Event): void {
  const link = event.currentTarget as HTMLButtonElement;
  const heading = link.ownerDocument.getElementById(`garage-vfx-heading-${category}`);
  const catalog = link.closest<HTMLElement>('.garage-catalog-scroll');
  garageEffectFocus.value = category;
  if (!catalog || !heading || !catalog.contains(heading)) return;
  // The category bar stays fixed at the top of the catalog, so land the heading just below it.
  const bar = link.closest<HTMLElement>('.garage-vfx-toolbar')?.offsetHeight ?? 0;
  const top = catalog.scrollTop + heading.getBoundingClientRect().top - catalog.getBoundingClientRect().top - bar - 7;
  catalog.scrollTop = top;
  heading.focus({ preventScroll: true });
}
const isPreviewActive = (id: SkinId, category: SkinCategory) => {
  void garageSkinState.revision;
  return selectedGarageSkins()[category] === id;
};
const isPreviewOnly = (id: SkinId, category: SkinCategory) =>
  isPreviewActive(id, category) && view(id)?.state !== 'equipped';
function equipSkin(id: SkinId, event: MouseEvent) {
  const action = event.currentTarget as HTMLButtonElement;
  const preview = action === document.activeElement
    ? action.closest('.garage-skin-card')?.querySelector<HTMLButtonElement>('.garage-skin-preview-hitarea')
    : undefined;
  if (!equipGarageSkin(id)) return;
  cue('equip-confirmed');
  // An equipped status replaces the action. Keep keyboard focus on the same card.
  if (preview) void nextTick(() => preview.focus({ preventScroll: true }));
}
// The action row names the current equipment state; the pill only adds trial/ownership detail.
const statusText = (id: SkinId, locale: string) => {
  const entry = view(id), zh = locale === 'zh-TW';
  if (entry?.state === 'equipped' && !entry.owned) return zh ? '試用中' : 'Trial active';
  return entry?.state === 'owned' ? (zh ? '已擁有' : 'Owned') : '';
};

</script>

<template>
  <!-- The trial/equip action passes through the session-only entitlement controller. -->
  <section id="garage-vfx-catalog" class="garage-vfx-catalog" data-preview-contract="live-shared-aero" :data-release-mode="GARAGE_RELEASE_MODE"
    aria-labelledby="garage-vfx-catalog-heading">
    <h3 id="garage-vfx-catalog-heading" class="garage-visually-hidden">{{ locale === 'zh-TW' ? '外觀特效收藏' : 'VFX collection' }}</h3>
    <div class="garage-vfx-toolbar">
      <nav class="garage-vfx-index" aria-labelledby="garage-vfx-index-label">
        <span id="garage-vfx-index-label" class="garage-visually-hidden">{{ locale === 'zh-TW' ? '跳至特效分類' : 'Jump to effect category' }}</span>
        <GarageHudTab v-for="category in displayCategories" :key="category"
          :aria-controls="'garage-vfx-heading-' + category" :aria-current="garageEffectFocus === category ? 'true' : undefined"
          :aria-label="categoryNames[category][locale === 'zh-TW' ? 'zh-TW' : 'en']" @click="jumpToCategory(category, $event)">
          <GarageSemanticIcon :icon="GARAGE_ICONS[`shop:${category}`]" />
          <span class="garage-vfx-chip-label">{{ categoryNames[category][locale === 'zh-TW' ? 'zh-TW' : 'en'] }}</span>
        </GarageHudTab>
      </nav>
      <button id="garage-vfx-info" type="button" class="garage-vfx-info" :aria-expanded="termsOpen" aria-controls="garage-vfx-terms"
        :aria-label="locale === 'zh-TW' ? '特效試用說明' : 'About VFX trials'" @click="termsOpen = !termsOpen">
        <span aria-hidden="true">i</span>
      </button>
      <div v-show="termsOpen" id="garage-vfx-terms" class="garage-vfx-terms">
        <p>{{ GARAGE_RELEASE_MODE === 'trial' ? (locale === 'zh-TW' ? '點選卡片即可在車上預覽。免費試用期間可暫時裝備，重新載入後記住此帳號最後的選擇；不代表永久擁有，試用結束後會還原為預設。' : 'Tap a card to preview it on the car. Free trial: equip it for now and your last pick is remembered on reload for this account. This is not ownership; it returns to default when the trial ends.') : (locale === 'zh-TW' ? '預覽不會解鎖外觀。裝備需要有效擁有權。' : 'Preview does not unlock skins. Equip requires ownership.') }}</p>
        <p>{{ locale === 'zh-TW' ? '特效僅改變外觀，不影響速度、獎勵或舊有車漆。' : 'Cosmetics only. Speed, rewards and existing paints are unchanged.' }}</p>
      </div>
    </div>
    <section v-show="garageStudioView.effectsVisible" id="garage-vfx-live-loadout" class="garage-vfx-live-loadout" :aria-label="locale === 'zh-TW' ? '目前外觀特效' : 'Current VFX appearance'">
      <h4>{{ locale === 'zh-TW' ? '目前外觀特效' : 'Current VFX appearance' }}</h4>
      <ul class="garage-vfx-loadout-grid">
        <li v-for="item in liveLoadout" :key="item.category" class="garage-vfx-loadout-tile"
          :data-loadout-category="item.category" :data-preview-skin="item.id"
          :data-equipped-skin="item.equipped" :data-preview-only="String(item.id !== item.equipped)"
          :data-owned="String(item.owned)" :style="{ '--card-hue': skinAccentHue(item.id) }">
          <span class="garage-loadout-art">
            <GarageArtworkImage :src="item.artwork.src"
              :fallback-src="item.artwork.hasRaster ? item.artwork.fallback : ''"
              :size="item.artwork.cssSize" alt=""
              :fallback-text="categoryNames[item.category][locale === 'zh-TW' ? 'zh-TW' : 'en']" />
          </span>
          <strong>{{ categoryNames[item.category][locale === 'zh-TW' ? 'zh-TW' : 'en'] }}</strong>
          <span class="garage-loadout-name">{{ item.name[locale === 'zh-TW' ? 'zh-TW' : 'en'] }}</span>
          <small class="garage-loadout-status" aria-live="polite">{{
            item.id !== item.equipped
              ? (locale === 'zh-TW' ? '預覽中' : 'Previewing')
              : !item.owned
                ? (locale === 'zh-TW' ? '試用中' : 'Trial active')
                : (locale === 'zh-TW' ? '已裝備' : 'Equipped')
          }}</small>
        </li>
      </ul>
    </section>
    <div v-for="category in displayCategories" :key="category" class="garage-vfx-category" :data-vfx-category="category">
      <h4 :id="`garage-vfx-heading-${category}`" tabindex="-1"><GarageSemanticIcon :icon="GARAGE_ICONS[`shop:${category}`]" />{{ categoryNames[category][locale === 'zh-TW' ? 'zh-TW' : 'en'] }}</h4>
      <GaragePreviewTier v-if="category === 'thruster'" :locale="locale" />
      <div v-if="category === 'drift-trail' && showingDrift && garageStudioView.effectsVisible" :ref="el => driftPreview = el as HTMLElement | undefined">
        <GarageDriftPreview :key="garageStudioView.car" :skin="activeDrift.id" :locale="locale"
          :label="skinLabel(activeDrift.id, locale)" :poster="activeDrift.artwork.src" />
      </div>
      <ul>
        <li v-for="skin in entries.filter(entry => entry.category === category)" :key="skin.id"
          :data-skin="skin.id" :data-state="view(skin.id)?.state" :data-owned="String(view(skin.id)?.owned ?? false)"
          :data-preview-active="String(isPreviewActive(skin.id, skin.category))"
          :data-preview-only="String(isPreviewOnly(skin.id, skin.category))"
          class="garage-skin-card" :style="{ '--card-hue': skinAccentHue(skin.id) }">
          <!-- Native full-surface Preview control; Equip/Try is its sibling, not nested. -->
          <button class="garage-skin-preview-hitarea" type="button"
            :aria-label="`${locale === 'zh-TW' ? '預覽' : 'Preview'} ${skinLabel(skin.id, locale)}`"
            :aria-pressed="isPreviewActive(skin.id, skin.category)"
            :aria-describedby="view(skin.id)?.state === 'equipped' ? 'garage-skin-equipped-' + skin.id : undefined"
            @click="previewSkin(skin.id, skin.category)">
            <GarageSkinCardFace :skin-id="skin.id" :locale="locale" />
            <small class="garage-skin-status">{{ statusText(skin.id, locale) }}</small>
            <small class="garage-skin-preview-label" :aria-hidden="!isPreviewOnly(skin.id, skin.category)">{{ locale === 'zh-TW' ? '預覽中' : 'Previewing' }}</small>
          </button>
          <div class="garage-vfx-actions">
            <span v-if="view(skin.id)?.state === 'equipped'" :id="'garage-skin-equipped-' + skin.id" class="garage-skin-equipped">
              <span class="garage-skin-equipped-mark" aria-hidden="true">✓</span>
              <span>{{ locale === 'zh-TW' ? '已裝備' : 'Equipped' }}</span>
            </span>
            <button v-else class="garage-skin-action" type="button" :disabled="!view(skin.id)?.canEquip"
              @click.stop="equipSkin(skin.id, $event)">
              <CollectibleIcon :name="view(skin.id)?.canEquip ? 'tools' : 'locked'" />
              {{ view(skin.id)?.owned ? (locale === 'zh-TW' ? '裝備' : 'Equip') : GARAGE_RELEASE_MODE === 'trial' ? (locale === 'zh-TW' ? '免費試用' : 'Try free') : (locale === 'zh-TW' ? '未解鎖' : 'Locked') }}
            </button>
          </div>
        </li>
      </ul>
    </div>
    <GarageBadgeShowcase :locale="locale" />
  </section>
</template>

<style scoped>
.garage-vfx-catalog {
  --garage-vfx-card-min: 112px;
  container: garage-vfx / inline-size;
  border-top: 1px solid #35536a; margin-top: 14px; padding-top: 10px;
}
@media (width <= 430px), (max-height: 500px) and (orientation: landscape) {
  .garage-vfx-catalog { --garage-vfx-card-min: 96px; }
}
/* Racing-game garages keep the category strip pinned while the offers scroll beneath it. */
.garage-vfx-toolbar {
  position: sticky; top: 0; z-index: 3;
  display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 6px;
  margin: 0 0 10px; padding: 5px 0;
  background: linear-gradient(#0a1622f7, #0a1622ee);
  box-shadow: 0 -8px 0 #0a1622f7, 0 6px 10px -6px #000a;
}
.garage-vfx-index {
  display: flex; gap: 5px; min-width: 0;
  overflow-x: auto; overscroll-behavior-inline: contain; scrollbar-width: none;
  color: #d4e5f2; font-size: 12px; font-weight: 750;
}
.garage-vfx-index::-webkit-scrollbar { display: none; }
.garage-vfx-index button {
  flex: 1 0 auto; white-space: nowrap; overflow-wrap: normal;
  display: flex; align-items: center; justify-content: center; gap: 6px;
}
/* Fit the category controls on first entry as well as after selection.
   Narrow lanes keep accessible category names and 44px targets. */
@container garage-vfx (width < 520px) {
  .garage-vfx-index { flex-wrap: wrap; overflow: visible; }
  .garage-vfx-index button { flex: 1 0 auto; }
  .garage-vfx-index .garage-vfx-chip-label { display: none; }
}
@container garage-vfx (360px <= width < 520px) {
  .garage-vfx-index [aria-current="true"] .garage-vfx-chip-label { display: inline; }
}

.garage-vfx-info {
  box-sizing: border-box; display: grid; place-items: center;
  inline-size: 44px; block-size: 44px; padding: 0;
  border: 1px solid #4b7894; border-radius: 50%;
  background: radial-gradient(circle at 40% 25%, #2e5670, #10222f 70%);
  box-shadow: inset 0 1px #ffffff26, 0 2px 6px #0007;
  color: #cdeffd; font: italic 800 16px/1 Georgia, serif; cursor: pointer;
}
/* Five 44px tabs, 20px in gaps, and the 44px info key plus its 6px gutter
   cannot share a line below 290px. Keep the nav full width in that case. */
@container garage-vfx (width < 290px) {
  .garage-vfx-toolbar { grid-template-columns: minmax(0, 1fr); }
  .garage-vfx-toolbar .garage-vfx-info { justify-self: end; }
}
.garage-vfx-info[aria-expanded="true"] { border-color: #74ebff; color: #fff; box-shadow: inset 0 1px #ffffff26, 0 0 10px #2bd4ff66; }
.garage-vfx-info:active { box-shadow: inset 0 2px 5px #000a; }
.garage-vfx-info:focus-visible { outline: 3px solid #74ebff; outline-offset: 2px; }
.garage-vfx-terms {
  grid-column: 1 / -1; padding: 7px 10px; border: 1px solid #315875; border-radius: 9px;
  background: #0e1c2a; color: #c2d4e3; font-size: 12px; line-height: 1.45;
}
.garage-vfx-terms p { margin: 0; }
.garage-vfx-terms p + p { margin-top: 4px; }
.garage-vfx-category > h4:focus-visible {
  outline: 2px solid var(--motorsport-focus, #a4e6ff); outline-offset: 2px;
}
.garage-vfx-live-loadout {
  padding: 8px; border: 1px solid #314d62; border-radius: 12px;
  background: linear-gradient(155deg, #142737, #0b1724 82%);
}
.garage-vfx-live-loadout h4 { margin: 0 0 6px; font-size: 13px; color: #e2f8ff; }
/* The loadout uses the card grid, so five slots sit in one row on a wide panel. */
.garage-vfx-loadout-grid {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--garage-vfx-card-min)), 1fr));
  gap: 6px; padding: 0; margin: 0; list-style: none;
}
.garage-vfx-loadout-tile {
  display: flex; flex-direction: column; align-items: center; min-width: 0;
  gap: 2px; padding: 5px 2px 6px; box-sizing: border-box; text-align: center;
  border: 1px solid #315875; border-radius: 10px;
  background: radial-gradient(ellipse at center 24%, hsl(var(--card-hue) 52% 43% / .17), transparent 72%), #0e1c2a;
}
.garage-loadout-art {
  width: 88px; height: 88px; max-width: 100%; padding: 4px; box-sizing: border-box;
  display: grid; place-items: center; position: relative;
  border-radius: 10px; background: radial-gradient(circle, hsl(var(--card-hue) 66% 51% / .14), transparent 76%);
}
.garage-loadout-art :deep(.artwork-img) { object-fit: contain; max-width: 100%; max-height: 100%; }
.garage-vfx-loadout-tile strong { color: #e8faff; font-size: 12px; line-height: 1.25; }
.garage-loadout-name { font-size: 11px; line-height: 1.3; color: #d3e7f4; overflow-wrap: anywhere; }
.garage-loadout-status { font-size: 11px; font-weight: 750; color: #83f0da; }
.garage-vfx-loadout-tile[data-preview-only="true"] {
  border-color: hsl(var(--card-hue) 63% 70% / .8); box-shadow: inset 0 2px hsl(var(--card-hue) 67% 64% / .37);
}
.garage-vfx-loadout-tile[data-preview-only="true"] .garage-loadout-status { color: #bcecff; }
.garage-vfx-message { font-size: 12px; line-height: 1.45; color: #c2d4e3; margin: 6px 0 10px; }
.garage-vfx-category { margin: 12px 0; }
.garage-vfx-category h4 { font-size: 13px; margin: 0 0 7px; display: flex; gap: 8px; align-items: center; }
.garage-vfx-category h4::after { content: ''; flex: 1; height: 1px; background: linear-gradient(90deg, #456078, transparent); }
/* One dense card grid for every category: it adds columns as the panel widens. */
.garage-vfx-category ul {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--garage-vfx-card-min)), 1fr));
  gap: 6px; padding: 0; margin: 0; list-style: none;
}
/* Compact square art keeps five cards across a desktop panel and three on a phone. */
.garage-vfx-category :deep(.garage-vfx-art) { width: min(100%, 104px); height: auto; aspect-ratio: 1; }
.garage-vfx-category li.garage-skin-card {
  box-sizing: border-box; position: relative; isolation: isolate;
  min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 2px;
  padding: 0; text-align: center;
  border: 1px solid hsl(var(--card-hue) 63% 59% / .5);
  border-radius: 12px 5px 12px 5px;
  background: radial-gradient(ellipse at 50% 8%, hsl(var(--card-hue) 58% 40% / .23), transparent 72%),
    linear-gradient(155deg, #172939, #0b1624 79%);
  box-shadow: inset 0 1px #ffffff18, 0 5px 15px #0005;
  transition: border-color .18s ease, box-shadow .18s ease;
}
.garage-skin-card::after {
  content: ''; position: absolute; inset: 5px 5px auto; height: 1px;
  background: linear-gradient(90deg, transparent, hsl(var(--card-hue) 89% 74% / .5), transparent);
  pointer-events: none;
}
.garage-skin-preview-hitarea {
  position: relative; z-index: 1; flex: 1; width: 100%; min-height: 0;
  display: flex; flex-direction: column; align-items: center; gap: 3px;
  border: 0; border-radius: inherit; padding: 2px 0 4px; color: inherit;
  text-align: center; background: transparent; cursor: pointer; touch-action: manipulation;
}
/* Press feedback belongs to the whole card, never a dimmed box around its upper part. */
.garage-skin-preview-hitarea:active:not(:disabled) { filter: none; }
.garage-vfx-category li.garage-skin-card:has(> .garage-skin-preview-hitarea:active) { filter: brightness(.86); box-shadow: inset 0 2px 6px #030c16b8, inset 0 -1px 0 #cceaf55c; }
.garage-skin-preview-hitarea:focus-visible {
  outline: 3px solid #74ebff; outline-offset: 3px;
}
/* One state pill per card: "Previewing" takes the status pill's place instead of its own row. */
.garage-skin-status, .garage-skin-preview-label {
  font-size: 11px; min-height: 19px; padding: 1px 7px; border-radius: 999px;
  background: hsl(var(--card-hue) 82% 54% / .13);
  color: hsl(var(--card-hue) 91% 80%); border: 1px solid hsl(var(--card-hue) 60% 61% / .28);
  pointer-events: none;
}
/* An empty pill keeps its row, so starting a preview never moves the cards below. */
.garage-skin-status:empty { visibility: hidden; }
.garage-skin-preview-label { display: none; font-weight: 750; color: #bdefff; }
.garage-skin-card[data-preview-only="true"] .garage-skin-preview-label { display: block; }
.garage-skin-card[data-preview-only="true"] .garage-skin-status { display: none; }
.garage-vfx-actions { position: relative; z-index: 2; width: 100%; display: flex; justify-content: center; margin-top: auto; padding: 0 5px 5px; box-sizing: border-box; }
.garage-vfx-actions .garage-skin-action {
  display: block; min-height: 44px; width: 100%; border-radius: 10px 4px 10px 4px;
  border: 1px solid hsl(var(--card-hue) 57% 62% / .64);
  background: linear-gradient(125deg, hsl(var(--card-hue) 46% 26%), hsl(var(--card-hue) 55% 16%));
  color: #f4fdff; font-size: 12px; font-weight: 800; letter-spacing: .04em;
  text-shadow: 0 1px 2px #0008; box-shadow: inset 0 1px #ffffff21, 0 3px 9px #0005;
  cursor: pointer; transition: background .18s ease, filter .18s ease;
}
.garage-vfx-actions .garage-skin-action:disabled {
  background: linear-gradient(135deg, #223648, #142334); border-color: #456175;
  /* The disabled action is also the only status label; don't fade its text. */
  color: #b7cbd8; cursor: not-allowed; box-shadow: none; opacity: 1;
}
.garage-vfx-actions .garage-skin-action:focus-visible { outline: 3px solid #74ebff; outline-offset: 2px; }
.garage-skin-card[data-state="equipped"] .garage-skin-status { color: var(--garage-state-equipped-ink); border-color: var(--garage-state-equipped-edge); background: var(--garage-state-equipped-fill); }
/* Same reserved row height as the action, without its button plate or interactive affordance. */
.garage-skin-equipped {
  box-sizing: border-box; display: flex; align-items: center; justify-content: center; gap: 6px; width: 100%;
  min-height: 44px; padding: 0 6px; color: #abfae7; font-size: 12px; font-weight: 800;
  line-height: 1.25; text-align: center; overflow-wrap: anywhere;
}
.garage-skin-equipped-mark {
  box-sizing: border-box; display: grid; place-items: center; flex: 0 0 20px;
  height: 20px; border: 1px solid #66caaf; border-radius: 50%;
  background: radial-gradient(ellipse at 36% 14%, #8bf9d77a, transparent 60%),
    linear-gradient(165deg, #217768, #0b3934 55%, #071917);
  box-shadow: inset 0 1px 1px #d7ffee80, inset 0 -2px 2px #001e17a6, 0 2px 3px #0007;
  color: #d8fff4; text-shadow: 0 1px 1px #023229; font-size: 14px; line-height: 1;
}
@media (forced-colors: active) {
  .garage-skin-equipped, .garage-skin-equipped-mark { color: CanvasText; }
  .garage-skin-equipped-mark { background: Canvas; border-color: CanvasText; box-shadow: none; text-shadow: none; }
}
.garage-skin-action svg { width: 13px; height: 13px; margin-right: 3px; vertical-align: -2px; }
/* Locked art sits back until the player previews it. */
.garage-skin-card[data-state="locked"][data-preview-active="false"] :deep(.garage-vfx-art) { filter: saturate(.3) brightness(.72); }
/* The previewed card takes the shared cyan selection frame; its category hue stays in the art and pill. */
#garage-vfx-catalog .garage-vfx-category li.garage-skin-card[data-preview-active="true"] {
  border-color: var(--garage-select-edge);
  box-shadow: var(--garage-select-rail), var(--garage-select-glow);
}
.garage-skin-card[data-preview-only="true"] .garage-skin-action:enabled {
  background: linear-gradient(128deg, hsl(var(--card-hue) 70% 34%), hsl(var(--card-hue) 48% 21%));
}
@media (hover: hover) and (pointer: fine) {
  .garage-vfx-category li.garage-skin-card:not([data-preview-active="true"]):hover {
    border-color: var(--garage-hover-edge);
    box-shadow: var(--garage-hover-glow);
  }
  .garage-vfx-actions .garage-skin-action:enabled:hover { filter: brightness(1.11); }
}
@media (hover: none) {
  .garage-vfx-category li.garage-skin-card:active { box-shadow: inset 0 2px 6px #030c16b8, inset 0 -1px 0 #cceaf55c; }
}
@media (prefers-reduced-motion: reduce), (prefers-reduced-data: reduce) {
  .garage-vfx-catalog *, .garage-vfx-catalog *::after { animation: none !important; transition: none !important; }
}
</style>
