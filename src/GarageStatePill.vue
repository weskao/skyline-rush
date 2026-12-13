<script setup lang="ts">
import { computed } from 'vue';
import CollectibleIcon from './CollectibleIcon.vue';
import { GARAGE_STATE_ICON, GARAGE_STATE_TONE, garageStateLabel, type GarageItemState } from './garage-state-pill.ts';

const props = defineProps<{ state: GarageItemState; locale: string }>();
const icon = computed(() => GARAGE_STATE_ICON[props.state]);
const tone = computed(() => GARAGE_STATE_TONE[props.state]);
</script>

<template>
  <span class="garage-state-pill" :data-garage-state="state" :data-garage-tone="tone">
    <CollectibleIcon :name="icon" />{{ garageStateLabel(state, locale) }}
  </span>
</template>

<style>
.garage-state-pill {
  --pill-ink: var(--garage-state-neutral-ink);
  --pill-edge: var(--garage-state-neutral-edge);
  --pill-face: var(--garage-state-neutral-face);
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 12px 2px 9px; border: 1px solid var(--pill-edge); border-radius: 2px;
  /* Angled tag from the card-state concept board; the face colour carries the state on the cut edges. */
  clip-path: polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%);
  color: var(--pill-ink); background: var(--pill-face);
  font-size: 11px; font-weight: 700; line-height: 1.3;
}
.garage-state-pill[data-garage-tone="trial"] {
  --pill-ink: var(--garage-state-trial-ink);
  --pill-edge: var(--garage-state-trial-edge);
  --pill-face: var(--garage-state-trial-face);
}
.garage-state-pill[data-garage-tone="owned"] {
  --pill-ink: var(--garage-state-owned-ink);
  --pill-edge: var(--garage-state-owned-edge);
  --pill-face: var(--garage-state-owned-face);
}
.garage-state-pill[data-garage-tone="equipped"] {
  --pill-ink: var(--garage-state-equipped-ink);
  --pill-edge: var(--garage-state-equipped-edge);
  background: var(--garage-state-equipped-fill);
}
.garage-state-pill[data-garage-state] .collectible-icon { inline-size: 16px; block-size: 16px; flex-basis: 16px; filter: none; }
</style>

<style src="./garage-design-tokens.css"></style>
