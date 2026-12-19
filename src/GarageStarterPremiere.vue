<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import AcquisitionCarStage from './AcquisitionCarStage.vue';
import CollectibleIcon from './CollectibleIcon.vue';
import { CARS, carArtwork, type CarId } from './car-catalog.ts';
import { garageCars } from './garage-view-state.ts';
import { dialogNavigation } from './dialog-navigation.ts';
import { t } from './i18n.ts';

const props = defineProps<{ locale: string }>();
const labels = {
  en: { title: 'Vehicle premiere', watch: 'Watch premiere', close: 'Close' },
  'zh-TW': { title: '車款亮相', watch: '觀看亮相', close: '關閉' },
} as const;
const copy = computed(() => props.locale === 'zh-TW' ? labels['zh-TW'] : labels.en);
const name = (car: CarId) => t(`car.${car}`, undefined, props.locale);
const premieres = computed(() => (Object.keys(CARS) as CarId[]).filter(car =>
  CARS[car].stars === 0 || (car === 'riftfin-t2' && garageCars.access[car] === 'owned')));
const dialog = ref<HTMLDialogElement>();
const selected = ref<CarId | null>(null);
const loadout = computed(() => selected.value ? { car: selected.value } : null);
const artwork = computed(() => selected.value ? import.meta.env.BASE_URL + carArtwork(selected.value) : '');
const failedArt = ref(false);
let navigation: ReturnType<typeof dialogNavigation> | undefined;
let trigger: HTMLElement | undefined;

onMounted(() => {
  navigation = dialogNavigation(dialog.value!, () => { selected.value = null; }, () => {
    trigger?.focus({ preventScroll: true });
    trigger = undefined;
  });
});
onUnmounted(() => navigation?.close(true));

function open(car: CarId, event: MouseEvent) {
  if (dialog.value?.open || !premieres.value.includes(car)) return;
  trigger = event.currentTarget as HTMLElement;
  failedArt.value = false;
  selected.value = car;
  navigation?.open();
}
function close() { navigation?.close(); }
</script>

<template>
  <div v-if="premieres.length" class="starter-premiere-actions" role="group" :aria-label="copy.title">
    <span class="starter-premiere-caption">{{ copy.watch }}</span>
    <button v-for="car in premieres" :key="car" type="button" class="text-button" aria-haspopup="dialog"
      :aria-label="`${copy.watch}: ${name(car)}`" @click="open(car, $event)">
      <CollectibleIcon name="play" /><span>{{ name(car) }}</span>
    </button>
  </div>

  <Teleport to="body">
    <dialog id="garage-starter-premiere" ref="dialog" class="acquisition-reveal starter-premiere"
      data-wide-frame :aria-label="copy.title" aria-describedby="starter-premiere-name" @cancel.prevent="close">
      <section v-if="loadout" class="acquisition-hero" data-kind="car" data-art-style="cutout" :data-car-showcase="loadout.car">
        <div class="acquisition-stage" aria-hidden="true">
          <div class="acquisition-grid"></div>
          <AcquisitionCarStage :loadout="loadout" />
          <img v-if="!failedArt" class="acquisition-art" :src="artwork" alt="" @error="failedArt = true">
          <div v-else class="acquisition-emblem"><CollectibleIcon name="car" /></div>
        </div>
        <div class="acquisition-copy">
          <p class="acquisition-status">{{ copy.title }}</p>
          <h2 id="starter-premiere-name">{{ name(loadout.car) }}</h2>
        </div>
      </section>
      <footer class="acquisition-footer">
        <button type="button" class="acquisition-continue" autofocus @click="close">{{ copy.close }}</button>
      </footer>
    </dialog>
  </Teleport>
</template>

<style scoped>
.starter-premiere-actions {
  display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
  min-width: 0; margin-block: 8px 12px;
}
.starter-premiere-caption {
  flex: 1 0 100%; color: #b9cfe1; font-size: .8rem; font-weight: 750;
}
.starter-premiere-actions button {
  display: inline-flex; align-items: center; justify-content: flex-start;
  flex: 1 1 auto; min-width: 0; min-height: 44px; padding: 6px 9px;
  text-align: start; overflow-wrap: anywhere;
}
/* A fully opaque backdrop lets the normal render lifecycle rest the covered Garage canvas. */
.starter-premiere::backdrop { background: #070c15; animation: none; }
</style>
