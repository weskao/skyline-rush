import { SKIN_CATEGORIES } from './garage-skin-catalog.ts';
import { currentGarageSkins, selectedGarageSkins } from '#garage-skin-runtime';
import { garageStudioView } from './garage-view-state.ts';
import type { SkinCategory, SkinId } from './garage-skin-catalog.ts';

interface SkinWorld {
  setCosmeticSkins?(ids: Record<SkinCategory, SkinId>): void;
  setGarageSkinPreview?(ids: Record<SkinCategory, SkinId>, home?: boolean, visible?: boolean): void;
}

/** Publish the equipped skins to the world and the previewed ones to the Garage stage and its preview markers. */
export function createGarageSkinSync(garageScreen: HTMLDialogElement, preview: HTMLElement, getWorld: () => SkinWorld | null | undefined, inspect: () => void) {
  return function syncSkins(): void {
    const equipped = currentGarageSkins();
    const inGarage = garageScreen.open;
    const selected = inGarage ? selectedGarageSkins() : equipped;
    getWorld()?.setCosmeticSkins?.(equipped);
    getWorld()?.setGarageSkinPreview?.(
      selected, inGarage && garageStudioView.page === 'home', !inGarage || garageStudioView.effectsVisible,
    );
    for (const category of SKIN_CATEGORIES) {
      preview.setAttribute(`data-skin-preview-${category}`, selected[category]);
      preview.setAttribute(`data-skin-equipped-${category}`, equipped[category]);
    }
    inspect();
  };
}
