<script setup lang="ts">
import CollectibleIcon from './CollectibleIcon.vue';
import { computed } from 'vue';
import GarageCarOffer from '#garage-car-offer';
import { AVAILABLE_CARS, CARS, isCarAvailable, carArtwork, hasTrial, trialEndsAt, type CarId } from './car-catalog.ts';
import GarageArtworkImage from './GarageArtworkImage.vue';
import GarageStarterPremiere from './GarageStarterPremiere.vue';
import { garageCars, garageStudioView } from './garage-view-state.ts';
import { formatDate, t } from './i18n.ts';

// garage-ui.ts owns the click (equip, save, world); this component renders the car shown separately from the equipped car.
const props = defineProps<{ locale: string }>();
const text = (key: string, params?: Record<string, number | string>): string => t(key, params, props.locale);
const STAR_CARS = (Object.keys(AVAILABLE_CARS) as CarId[]).filter(id => (CARS[id].stars ?? 0) > 0); // each one's star row; trial cars add a button; points cars use the offer
const access = (id: CarId) => garageCars.access[id];
const offer = computed(() => {
  const id = garageCars.previewCar;
  if (!isCarAvailable(id) || access(id) !== 'locked') return;
  const car = CARS[id];
  return car.stars === null ? { id, cost: car.points } : undefined;
});
const trialExpiry = (startedAt: number) => formatDate(trialEndsAt(startedAt), { dateStyle: 'short', timeStyle: 'short' }, props.locale);
const artworkBase = import.meta.env.BASE_URL;
</script>

<template>
  <section class="garage-cars">
    <h3 id="garage-cars-title">{{ text('garage.cars') }}</h3>
    <div class="garage-car-options" role="group" :aria-label="text('garage.cars.pick')">
      <button v-for="(_, id) in AVAILABLE_CARS" :key="id" type="button" :data-car="id" :data-car-access="access(id)" :data-car-preview="garageCars.previewCar === id"
        :aria-label="text('car.' + id)" :aria-describedby="access(id) !== 'owned' ? `car-trial-${id}` : undefined" :aria-pressed="id === (garageCars.previewCar ?? garageStudioView.car)" :data-car-equipped="id === garageStudioView.car">
        <span class="garage-car-art" aria-hidden="true">
          <GarageArtworkImage :src="artworkBase + carArtwork(id)" :size="144" :height="66" alt="" />
        </span>
        <span class="garage-car-name">{{ text('car.' + id) }}</span>
        <span class="garage-car-badge" aria-hidden="true"><CollectibleIcon :name="id === garageStudioView.car ? 'check' : access(id) === 'locked' ? 'locked' : 'car'" />{{ id === garageStudioView.car ? text('car.inUse') : garageCars.previewCar === id ? text('car.previewing') : access(id) === 'locked' ? text('car.preview') : text('car.select') }}</span>
      </button>
    </div>
    <GarageCarOffer v-if="offer" :key="offer.id" :car="offer.id" :cost="offer.cost" :locale="locale" />
    <GarageStarterPremiere :locale="locale" />
    <div v-if="STAR_CARS.some(id => access(id) !== 'owned')" class="garage-car-trials">
    <template v-for="id in STAR_CARS" :key="id">
      <div v-if="access(id) !== 'owned'" :id="`car-trial-${id}`" class="garage-car-trial" :data-trial-car="id">
        <strong>{{ text('car.' + id) }}</strong>
        <span>{{ text('car.trial.progress', { stars: garageCars.stars, need: CARS[id].stars ?? 0 }) }}</span>
        <template v-if="hasTrial(id)">
          <span v-if="access(id) === 'trial' && garageCars.trials[id] !== undefined">
            {{ text('car.trial.trialUntil', { time: trialExpiry(garageCars.trials[id]) }) }}
          </span>
          <button v-else-if="garageCars.trials[id] === undefined" type="button" class="text-button" :data-car-trial="id"
            :aria-label="`${text('car.' + id)} · ${text('car.trial.startTrial')}`"><CollectibleIcon name="play" />
            {{ text('car.trial.startTrial') }}
          </button>
          <span v-else>{{ text('car.trial.trialEnded') }}</span>
        </template>
      </div>
    </template>
    </div>
    <p v-if="garageCars.trialError" class="garage-car-trial" role="status">{{ text('car.trial.trialError') }}</p>
  </section>
</template>

<style>
.garage-car-trials { display: grid; gap: 4px; min-width: 0; }
.garage-car-trial { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: center; margin: 6px 0 0; font-size: .8rem; color: #cfdaeb; }
.garage-car-trial .text-button { min-height: 44px; padding: 5px 10px; }
/* Same card language as the paint collection (garage-card-styles.css): cyan frame = selected, filled equipped pill (state tokens) = in use. */
#garage-screen .garage-car-options { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr)); gap: 10px; margin-bottom: 12px; }
#garage-screen .garage-car-options button {
  --car-light: #5caee34d;
  display: grid; grid-template-rows: auto 1fr auto; justify-items: center; align-items: center; gap: 5px;
  position: relative; overflow: hidden; min-width: 0; min-height: 44px; padding: 8px 8px 9px;
  border: 2px solid #2b5878; border-radius: 15px;
  background: linear-gradient(180deg, #0c2e49, #071828 83%); color: #a9c3d6; text-align: center; cursor: pointer;
  box-shadow: inset 0 1px #5ad9ff2e, 0 4px 14px #0008;
  transition: border-color .18s ease, box-shadow .18s ease, color .18s ease;
}
#garage-screen .garage-car-options button[data-car="crimson-gt"] { --car-light: #ed606655; }
#garage-screen .garage-car-options button[data-car="riftfin-t2"] { --car-light: #9fb4c855; }
#garage-screen .garage-car-options button[data-car="solar-vortex-gt"] { --car-light: #ffc34966; }
#garage-screen .garage-car-options button:active { box-shadow: inset 0 2px 6px #030c16b8, inset 0 -1px 0 #cceaf55c; }
#garage-screen .garage-car-options > button[data-car]:focus-visible { outline: 2px solid #dbffff; outline-offset: -3px; }
/* The car not in use steps back, so the lit one reads as the choice at a glance. */
#garage-screen .garage-car-art {
  display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); place-items: center;
  width: min(100%, 144px); min-width: 0; aspect-ratio: 144 / 66;
  background: radial-gradient(ellipse at 50% 70%, var(--car-light), transparent 68%);
  filter: saturate(.8) brightness(.8);
}
#garage-screen .garage-car-name { font-size: clamp(12px, 1.5vw, 14px); font-weight: 850; line-height: 1.3; letter-spacing: .02em; overflow-wrap: anywhere; text-shadow: 0 1px 3px #000e; }
#garage-screen .garage-car-badge {
  border: 1px solid #3f6f8f; border-radius: 999px; padding: 2px 10px; font-size: 11px; font-weight: 800; line-height: 1.4;
  color: #9fc4dc; background: #0a2538;
  transition: color .18s ease, border-color .18s ease, box-shadow .18s ease;
}
#garage-screen .garage-car-options button[aria-pressed="true"] {
  border-color: var(--garage-select-edge); color: #f5fbff;
  background: radial-gradient(ellipse at 50% 0, var(--car-light), transparent 64%), linear-gradient(180deg, #14506f, #0a2438 78%);
  box-shadow: 0 0 0 2px #6de6f440, 0 0 12px #6de6f44d, inset 0 1px #b3ffffa0;
}
#garage-screen .garage-car-options button[aria-pressed="true"] .garage-car-art { filter: none; }
#garage-screen .garage-car-options button[data-car-equipped="true"] .garage-car-badge {
  color: var(--garage-state-equipped-ink); border-color: var(--garage-state-equipped-edge); background: var(--garage-state-equipped-fill);
}
@media (hover: hover) and (pointer: fine) {
  #garage-screen .garage-car-options > button[data-car] {
    @media (forced-colors: none) {
      isolation: isolate;
      &::before {
        content: ''; position: absolute; inset: 0; z-index: -1;
        border-radius: inherit; pointer-events: none; opacity: 0;
        background: linear-gradient(115deg, #a8dfff50, #3a8abb33 48%, transparent 88%);
        box-shadow: inset 0 0 0 1px var(--garage-hover-edge), inset 0 2px #d4f4ff8c;
      }
      &:hover:not(:where(:disabled, :active, [aria-disabled="true"])) {
        color: var(--garage-hover-ink);
        &::before { opacity: 1; }
        &:is([aria-pressed="true"], [data-car-preview="true"])::before { opacity: .45; }
        & > .garage-car-art { filter: none; }
      }
      @media (prefers-reduced-motion: no-preference) {
        body:not(.vfx-comfort, [data-vfx-enabled="false"]) & {
          &::before { transition: opacity var(--dur-fast) var(--ease-out); }
          & > .garage-car-art { transition: transform var(--dur-fast) var(--ease-out); }
          &:hover:not(:where(:disabled, :active, [aria-disabled="true"])) > .garage-car-art {
            transform: translateY(-2px);
          }
        }
      }
    }
    @media (forced-colors: active) {
      &:hover:not(:where(:disabled, :active, :focus-visible, [aria-disabled="true"])) {
        outline: 2px dashed Highlight; outline-offset: -3px;
      }
    }
  }
}
@media (prefers-reduced-motion: reduce) {
  #garage-screen .garage-car-options button, #garage-screen .garage-car-options button * { transition: none; }
}
</style>
