import { setWave3DemoAccount } from '#wave3-demo-race';
import { currentGarageSkins, selectedGarageSkins, subscribeGarageSkins, setGarageSkinAccount } from '#garage-skin-runtime';
import { SKIN_CATEGORIES, type SkinCategory, type SkinId } from './garage-skin-catalog.ts';
import { garageStudioView } from './garage-view-state.ts';

export interface GarageSkinPreviewWorld {
  setCosmeticSkins?(ids: Record<SkinCategory, SkinId>): void;
  setGarageSkinPreview?(ids: Record<SkinCategory, SkinId>, home?: boolean, visible?: boolean): void;
}

interface GarageSkinPreviewOptions {
  garageScreen: Pick<HTMLDialogElement, 'open'>;
  preview: Pick<HTMLElement, 'setAttribute'>;
  getWorld(): GarageSkinPreviewWorld | null | undefined;
  inspect(): void;
  subscribeAccount(listener: (uid: string | null) => void): void;
}

/** Keep a staged showroom effect separate from the equipped effect sent to the race. */
export function setupGarageSkinPreview({
  garageScreen, preview, getWorld, inspect, subscribeAccount,
}: GarageSkinPreviewOptions): () => void {
  function syncSkins(): void {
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
  }
  subscribeGarageSkins(equipped => {
    syncSkins();
    if (equipped && garageScreen.open && !garageStudioView.effectsVisible) garageStudioView.effectsReminder++;
  });
  subscribeAccount(accountId => {
    setGarageSkinAccount(accountId);
    setWave3DemoAccount(accountId);
  });
  return syncSkins;
}
