import type { SkinCategory } from './garage-skin-catalog.ts';
import type { AcquisitionItem } from './acquisition-reveal.ts';
import { wave3CurrencyArtUrl } from './wave3-demo-art.ts';
import type { DemoCurrency } from './wave3-experience-contract.ts';

// Demo currencies keep their approved A-03 Wave 3 artwork.
const WAVE3_CURRENCY_ART: Record<string, DemoCurrency> = { 'demo-points': 'points', 'wallet-coin': 'coins', diamond: 'diamonds' };

// The Triple burst medal reuses the native 216px NITRO artwork (up to 72 CSS px).
const TRIPLE_BURST_ICON = 'nitro-chain';
export const careerMedalIcon = (id: string): typeof TRIPLE_BURST_ICON | undefined =>
  id === TRIPLE_BURST_ICON ? TRIPLE_BURST_ICON : undefined;

export function collectibleIconUrl(name: string): string {
  const base = import.meta.env?.BASE_URL ?? '/';
  if (name === TRIPLE_BURST_ICON) return `${base}feature-assets/mobile-controls-hud/raster/hud-nitro@3x.webp`;
  return Object.hasOwn(WAVE3_CURRENCY_ART, name)
    ? wave3CurrencyArtUrl(WAVE3_CURRENCY_ART[name]!)
    : `${base}feature-assets/collectible-ui/${name}@3x.webp`;
}

export const skinCategoryIcon: Record<SkinCategory | 'all', string> = {
  all: 'collection', thruster: 'equipment', airflow: 'airflow', 'nitro-trail': 'nitro',
  'launch-flare': 'launch', 'drift-trail': 'drift',
};

export const currencyIcon: Record<DemoCurrency, string> = {
  points: 'demo-points', coins: 'wallet-coin', diamonds: 'diamond',
};

export function acquisitionItemIcon(item: AcquisitionItem): string {
  const { id, kind, scope } = item;
  if (kind === 'currency' && scope === 'demo' && Object.hasOwn(currencyIcon, id)) {
    return currencyIcon[id as DemoCurrency];
  }
  return kind === 'medal' && scope !== 'demo' ? careerMedalIcon(id) ?? kind : kind;
}
