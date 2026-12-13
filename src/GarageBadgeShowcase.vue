<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import GarageArtworkTile from './GarageArtworkTile.vue';

defineProps<{ locale: string }>();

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
const badgeSrc = (id: string) =>
  `${import.meta.env.BASE_URL}feature-assets/garage-vfx-skins/redrawn-badges/${id}@3x.webp`;
const badgeTone: Record<(typeof badgeArt)[number], 'cyan' | 'magenta' | 'gold' | 'slate' | 'azure' | 'amber' | 'red'> = {
  'badge-equipped': 'cyan', 'badge-favorite': 'magenta', 'badge-limited': 'gold',
  'badge-locked': 'slate', 'badge-new': 'amber', 'badge-trial': 'gold',
  'rarity-common': 'slate', 'rarity-rare': 'azure', 'rarity-epic': 'magenta',
  'rarity-legendary': 'gold', 'rarity-mythic': 'red',
};


const showcase = ref<HTMLElement>();
const visibleShare = .45;
let reveal: IntersectionObserver | undefined;
onMounted(() => {
  if (!showcase.value || typeof IntersectionObserver !== 'function') return;
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting, intersectionRatio } of entries) {
      if (!isIntersecting || intersectionRatio < visibleShare) continue;
      target.setAttribute('data-badge-entered', '');
      observer.unobserve(target);
    }
  }, { threshold: visibleShare });
  reveal = observer;
  showcase.value.querySelectorAll('[data-badge-art]').forEach(tile => observer.observe(tile));
});
onUnmounted(() => reveal?.disconnect());
</script>

<template>
    <section id="garage-vfx-art-badges" ref="showcase" class="garage-art-showcase" :aria-label="locale === 'zh-TW' ? '徽章與稀有度素材展示' : 'Badge and rarity art preview'">
      <h4>{{ locale === 'zh-TW' ? '徽章與稀有度 · 素材展示' : 'Badges and rarity · art reference' }}</h4>
      <p class="garage-vfx-message">{{ locale === 'zh-TW' ? '僅展示 3× 原始素材，不代表已擁有、限時活動或已解鎖稀有度。' : 'Artwork reference only. No ownership, time-limited event or rarity entitlement is implied.' }}</p>
      <div class="garage-art-badges">
        <GarageArtworkTile v-for="id in badgeArt" :key="id" :id="id"
          :label="badgeLabel(id, locale)" :src="badgeSrc(id)"
          :tone="badgeTone[id]" :restored="true" :badge-reveal="true" />
      </div>
    </section>
</template>

<style src="./garage-badge-showcase.css"></style>
