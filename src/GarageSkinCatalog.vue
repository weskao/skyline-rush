<script setup lang="ts">
import CollectibleIcon from './CollectibleIcon.vue';
import { computed, inject, nextTick, ref, watch } from 'vue';
import GarageArtworkImage from './GarageArtworkImage.vue';
import GarageArtworkTile from './GarageArtworkTile.vue';
import { GARAGE_SKINS, SKIN_CATEGORIES, skinAccentHue, skinArtwork } from './garage-skin-catalog.ts';
import GarageSkinCardFace from './GarageSkinCardFace.vue';
import { garageSkinState, garageSkinEntry, selectGarageSkin, equipGarageSkin, selectedGarageSkins, currentGarageSkins } from './garage-skin-runtime.ts';
import GarageDriftPreview from './GarageDriftPreview.vue';
import GaragePreviewTier from './GaragePreviewTier.vue';
import type { SkinCategory, SkinId } from './garage-skin-catalog.ts';
import { garageStudioView } from './garage-view-state.ts';
import { GARAGE_RELEASE_MODE } from '#garage-release-config';

const cue = inject<(name: string) => void>('game-audio-cue', () => {});
const props = defineProps<{ locale: string; active?: boolean }>();
const driftPreview = ref<HTMLElement>();
const showingDrift = ref(false);
watch(() => props.active, active => { if (!active) showingDrift.value = false; });

// Source-only cosmetic status and rarity icon gallery. These artworks do not
// create a badge, inventory entitlement, artificial rarity or monetary offer.
const badgeArt = ['badge-equipped', 'badge-favorite', 'badge-limited', 'badge-locked',
  'badge-new', 'badge-trial', 'rarity-common', 'rarity-rare', 'rarity-epic',
  'rarity-legendary', 'rarity-mythic'] as const;
const badgeNames: Record<(typeof badgeArt)[number], readonly [string, string]> = {
  'badge-equipped': ['Equipped badge', '已裝備徽章'],
  'badge-favorite': ['Favorite badge', '收藏徽章'],
  'badge-limited': ['Limited badge', '限定徽章'],
  'badge-locked': ['Locked badge', '未解鎖徽章'],
  'badge-new': ['New badge', '新款徽章'],
  'badge-trial': ['Trial badge', '試用徽章'],
  'rarity-common': ['Common rarity', '普通稀有度'],
  'rarity-rare': ['Rare rarity', '稀有等級'],
  'rarity-epic': ['Epic rarity', '史詩等級'],
  'rarity-legendary': ['Legendary rarity', '傳說等級'],
  'rarity-mythic': ['Mythic rarity', '神話等級'],
};
const badgeLabel = (id: (typeof badgeArt)[number], locale: string): string =>
  badgeNames[id][locale === 'zh-TW' ? 1 : 0];
const nativePngBadges = new Set(['badge-equipped', 'badge-favorite', 'badge-limited']);
const badgeSrc = (id: string) =>
  `${import.meta.env.BASE_URL}feature-assets/garage-vfx-skins/raster/${id}@3x.${nativePngBadges.has(id) ? 'png' : 'webp'}`;
const badgeTone: Record<(typeof badgeArt)[number], 'cyan' | 'magenta' | 'gold' | 'slate' | 'azure' | 'amber' | 'red'> = {
  'badge-equipped': 'cyan', 'badge-favorite': 'magenta', 'badge-limited': 'gold',
  'badge-locked': 'slate', 'badge-new': 'amber', 'badge-trial': 'gold',
  'rarity-common': 'slate', 'rarity-rare': 'azure', 'rarity-epic': 'magenta',
  'rarity-legendary': 'gold', 'rarity-mythic': 'red',
};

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
  showingDrift.value = category === 'drift-trail';
  if (showingDrift.value) void nextTick(() => driftPreview.value?.scrollIntoView({ block: 'nearest' }));
}
const view = (id: SkinId) => { void garageSkinState.revision; return garageSkinEntry(id); };
// Scope jumps to the catalog, leaving the showroom, tab rail and outer viewport fixed.
function jumpToCategory(category: SkinCategory, event: Event): void {
  const link = event.currentTarget as HTMLButtonElement;
  const heading = link.ownerDocument.getElementById(`garage-vfx-heading-${category}`);
  const catalog = link.closest<HTMLElement>('.garage-catalog-scroll');
  if (!catalog || !heading || !catalog.contains(heading)) return;
  const top = catalog.scrollTop + heading.getBoundingClientRect().top - catalog.getBoundingClientRect().top - 7;
  catalog.scrollTop = top;
  heading.focus({ preventScroll: true });
}
const isPreviewActive = (id: SkinId, category: SkinCategory) => {
  void garageSkinState.revision;
  return selectedGarageSkins()[category] === id;
};
const isPreviewOnly = (id: SkinId, category: SkinCategory) =>
  isPreviewActive(id, category) && view(id)?.state !== 'equipped';
// The action button already says trial, equipped and locked: the pill only adds what the button cannot.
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
    <h3 id="garage-vfx-catalog-heading">{{ locale === 'zh-TW' ? '外觀特效收藏' : 'VFX collection' }}</h3>
    <p class="garage-vfx-message">{{ GARAGE_RELEASE_MODE === 'trial' ? (locale === 'zh-TW' ? '點選卡片即可在車上預覽。免費試用期間可暫時裝備，這不是擁有權；試用結束後會還原為預設。' : 'Tap a card to preview it on the car. Free trial: equip it for now. This is not ownership; it returns to default when the trial ends.') : (locale === 'zh-TW' ? '預覽不會解鎖外觀。裝備需要有效擁有權。' : 'Preview does not unlock skins. Equip requires ownership.') }}</p>
    <nav class="garage-vfx-index" aria-labelledby="garage-vfx-index-label">
      <span id="garage-vfx-index-label">{{ locale === 'zh-TW' ? '跳至特效分類' : 'Jump to effect category' }}</span>
      <button v-for="category in displayCategories" :key="category" type="button"
        :aria-controls="'garage-vfx-heading-' + category" @click="jumpToCategory(category, $event)">
        {{ categoryNames[category][locale === 'zh-TW' ? 'zh-TW' : 'en'] }}
      </button>
    </nav>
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
      <h4 :id="`garage-vfx-heading-${category}`" tabindex="-1">{{ categoryNames[category][locale === 'zh-TW' ? 'zh-TW' : 'en'] }}</h4>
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
            @click="previewSkin(skin.id, skin.category)">
            <GarageSkinCardFace :skin-id="skin.id" :locale="locale" />
            <small class="garage-skin-status">{{ statusText(skin.id, locale) }}</small>
            <small class="garage-skin-preview-label" :aria-hidden="!isPreviewOnly(skin.id, skin.category)">{{ locale === 'zh-TW' ? '預覽中' : 'Previewing' }}</small>
          </button>
          <div class="garage-vfx-actions">
            <button class="garage-skin-action" type="button" :disabled="!view(skin.id)?.canEquip"
              @click.stop="equipGarageSkin(skin.id) && cue('equip-confirmed')">
              <CollectibleIcon v-if="view(skin.id)?.state !== 'equipped'" :name="view(skin.id)?.canEquip ? 'tools' : 'locked'" />
              {{ view(skin.id)?.state === 'equipped' ? (locale === 'zh-TW' ? '已裝備' : 'Equipped') : view(skin.id)?.owned ? (locale === 'zh-TW' ? '裝備' : 'Equip') : GARAGE_RELEASE_MODE === 'trial' ? (locale === 'zh-TW' ? '免費試用' : 'Try free') : (locale === 'zh-TW' ? '未解鎖' : 'Locked') }}
            </button>
          </div>
        </li>
      </ul>
    </div>
    <section id="garage-vfx-art-badges" class="garage-art-showcase" :aria-label="locale === 'zh-TW' ? '徽章與稀有度素材展示' : 'Badge and rarity art preview'">
      <h4>{{ locale === 'zh-TW' ? '徽章與稀有度 · 素材展示' : 'Badges and rarity · art reference' }}</h4>
      <p class="garage-vfx-message">{{ locale === 'zh-TW' ? '僅展示 3× 原始素材，不代表已擁有、限時活動或已解鎖稀有度。' : 'Artwork reference only. No ownership, time-limited event or rarity entitlement is implied.' }}</p>
      <div class="garage-art-badges">
        <GarageArtworkTile v-for="id in badgeArt" :key="id" :id="id"
          :label="badgeLabel(id, locale)" :src="badgeSrc(id)"
          :tone="badgeTone[id]" :restored="true" />
      </div>
    </section>
    <p class="garage-vfx-message" role="status">{{ locale === 'zh-TW' ? '特效僅改變外觀，不影響速度、獎勵或舊有車漆。' : 'Cosmetics only. Speed, rewards and existing paints are unchanged.' }}</p>
  </section>
</template>

<style scoped>
.garage-vfx-catalog { border-top: 1px solid #35536a; margin-top: 14px; padding-top: 10px; }
.garage-vfx-catalog h3 { margin: 0 0 6px; font-size: 15px; }
.garage-vfx-index {
  display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 104px), 1fr));
  align-items: stretch; gap: 5px; margin: 8px 0 12px;
  color: #d4e5f2; font-size: 12px; font-weight: 750;
}
.garage-vfx-index > span { grid-column: 1 / -1; }
.garage-vfx-index button {
  box-sizing: border-box; inline-size: 100%; min-inline-size: 0; min-block-size: 44px;
  border: 1px solid #65829b; border-radius: 3px 10px;
  padding: 5px 8px; font: inherit; color-scheme: dark; color: #ecf8ff;
  background: linear-gradient(155deg, #2e4254, #101e2f);
}
.garage-vfx-index button { min-inline-size: 44px; cursor: pointer; overflow-wrap: anywhere; }
.garage-vfx-index button:focus-visible, .garage-vfx-category > h4:focus-visible {
  outline: 2px solid var(--motorsport-focus, #a4e6ff); outline-offset: 2px;
}
@media (hover: hover) and (pointer: fine) {
  .garage-vfx-index button:hover { border-color: #e2a46d; }
}
.garage-vfx-live-loadout {
  padding: 8px; border: 1px solid #314d62; border-radius: 12px;
  background: linear-gradient(155deg, #142737, #0b1724 82%);
}
.garage-vfx-live-loadout h4 { margin: 0 0 6px; font-size: 13px; color: #e2f8ff; }
/* Four tiles as one 2x2 block: the 226px tablet/landscape column still fits two 104px art frames. */
.garage-vfx-loadout-grid {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px; padding: 0; margin: 0; list-style: none;
}
.garage-vfx-loadout-tile {
  display: flex; flex-direction: column; align-items: center; min-width: 0;
  gap: 2px; padding: 5px 2px 6px; box-sizing: border-box; text-align: center;
  border: 1px solid #315875; border-radius: 10px;
  background: radial-gradient(ellipse at center 24%, hsl(var(--card-hue) 52% 43% / .17), transparent 72%), #0e1c2a;
}
.garage-loadout-art {
  width: 104px; height: 104px; max-width: 100%; padding: 4px; box-sizing: border-box;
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
/* 114px = 112px art frame + borders, so the art stays native 96px. */
.garage-vfx-category ul {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 114px), 1fr));
  gap: 6px; padding: 0; margin: 0; list-style: none;
}
/* Exactly four cards are one 2x2 block, like the loadout strip: never three and an orphan. */
.garage-vfx-category ul:has(> li:nth-child(4):last-child) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.garage-vfx-category li.garage-skin-card {
  box-sizing: border-box; position: relative; isolation: isolate;
  min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 2px;
  padding: 0; text-align: center;
  border: 1px solid hsl(var(--card-hue) 63% 59% / .5);
  border-radius: 12px 5px 12px 5px;
  background: radial-gradient(ellipse at 50% 8%, hsl(var(--card-hue) 58% 40% / .23), transparent 72%),
    linear-gradient(155deg, #172939, #0b1624 79%);
  box-shadow: inset 0 1px #ffffff18, 0 5px 15px #0005;
  transition: transform .18s ease, border-color .18s ease, box-shadow .18s ease;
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
.garage-vfx-category li.garage-skin-card:has(> .garage-skin-preview-hitarea:active) { filter: brightness(.86); transform: scale(.985); }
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
  cursor: pointer; transition: background .18s ease, filter .18s ease, transform .18s ease;
}
.garage-vfx-actions .garage-skin-action:disabled {
  background: linear-gradient(135deg, #223648, #142334); border-color: #456175;
  /* The disabled action is also the only status label; don't fade its text. */
  color: #b7cbd8; cursor: not-allowed; box-shadow: none; opacity: 1;
}
.garage-vfx-actions .garage-skin-action:focus-visible { outline: 3px solid #74ebff; outline-offset: 2px; }
.garage-skin-card[data-state="equipped"] .garage-skin-status { color: #70f3d6; border-color: #37bca286; }
/* Equipped and locked are both disabled buttons: a teal tick and a grey padlock tell them apart at a glance. */
.garage-skin-card[data-state="equipped"] .garage-skin-action:disabled { background: #0f2b2c; border-color: #37bca2; color: #70f3d6; }
.garage-skin-card[data-state="equipped"] .garage-skin-action::before { content: '✓ '; }
.garage-skin-action svg { width: 13px; height: 13px; margin-right: 3px; vertical-align: -2px; }
/* Locked art sits back until the player previews it. */
.garage-skin-card[data-state="locked"][data-preview-active="false"] :deep(.garage-vfx-art) { filter: saturate(.3) brightness(.72); }
/* The category colour stays local to the active card. */
#garage-vfx-catalog .garage-vfx-category li.garage-skin-card[data-preview-active="true"] {
  border-color: hsl(var(--card-hue) 94% 77%);
  box-shadow: inset 0 -3px hsl(var(--card-hue) 65% 60% / .78),
    inset 0 0 24px hsl(var(--card-hue) 73% 48% / .13), 0 5px 15px #0006;
}
.garage-skin-card[data-preview-only="true"] .garage-skin-action:enabled {
  background: linear-gradient(128deg, hsl(var(--card-hue) 70% 34%), hsl(var(--card-hue) 48% 21%));
}
@media (hover: hover) and (pointer: fine) {
  .garage-vfx-category li.garage-skin-card:hover {
    transform: translateY(-3px);
    border-color: hsl(var(--card-hue) 92% 72%);
    box-shadow: 0 9px 22px #0009, inset 0 1px hsl(var(--card-hue) 69% 69% / .33);
  }
  .garage-vfx-actions .garage-skin-action:enabled:hover { filter: brightness(1.11); transform: translateY(-1px); }
}
@media (hover: none) {
  .garage-vfx-category li.garage-skin-card:active { transform: scale(.99); }
}
.garage-art-showcase { margin: 18px 0 10px; padding-top: 14px; border-top: 1px solid #46688b; }
.garage-art-showcase h4 { color: #d4ddff; letter-spacing: .04em; }
/* 104px = 88px art frame + 7px card padding + borders: three badges fit the 328px list of a 360px phone. */
.garage-art-badges {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 104px), 1fr));
  gap: 6px;
  align-items: stretch;
}
.garage-art-showcase { min-width: 0; }
.garage-art-showcase h4 { margin-bottom: 10px; }
@media (prefers-reduced-motion: reduce), (prefers-reduced-data: reduce) {
  .garage-vfx-catalog *, .garage-vfx-catalog *::after { animation: none !important; transition: none !important; }
}
</style>
