import type { GarageView } from './ui-state-contracts.ts';
import { reactive, ref } from 'vue';
import type { GarageLighting } from './garage-stage.ts';
import type { CarAccess, CarId, TrialCar } from './car-catalog.ts';

// Event-driven presentation only; live race and WebGL state never enter Vue.
export const garageView = reactive<GarageView>({
  selected: 'pearl',
  status: 'Pearl · standard finish.',
  canUndo: false,
  equipDisabled: true,
  equipLabel: 'Standard finish equipped',
});

export function updateGarageView(fields: Partial<GarageView>) {
  Object.assign(garageView, fields);
}

export const garageSections = ['cars', 'paints', 'effects', 'missions', 'store', 'collection'] as const;
export const garageSectionView = ref<(typeof garageSections)[number]>('cars');
/** Effect category last chosen in Effects (tab or card): highlights its tab, never aims the camera. */
export const garageEffectFocus = ref('');

export const garageStudioView = reactive<{ page: 'home' | 'studio'; angle: string; autoRotate: boolean; mode: 'ground' | 'flight'; wing: boolean; doorsOpen: boolean; lighting: GarageLighting; effectsVisible: boolean; effectsReminder: number; ownedPaints: string[]; equippedPaint: string; car: CarId }>({
  page: 'home', angle: '', autoRotate: true, mode: 'ground', wing: false, doorsOpen:false, lighting: 'bright', effectsVisible: true, effectsReminder: 0, ownedPaints: ['pearl', 'crimson'], equippedPaint: 'pearl', car: 'roadster',
});
export function updateGarageStudioView(fields: Partial<typeof garageStudioView>) {
  Object.assign(garageStudioView, fields);
}

export const garageCars = reactive({
  stars: 0,
  trials: {} as Partial<Record<TrialCar, number>>,
  access: { roadster: 'owned', 'crimson-gt': 'locked', 'riftfin-t2': 'locked', 'cyan-widebody-gt': 'owned', 'solar-vortex-gt': 'locked' } as Record<CarId, CarAccess>,
  previewCar: null as CarId | null,
  trialError: false,
});
