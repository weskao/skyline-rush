import type { FoldableLayout, FoldableRect } from './foldable-layout.ts';

/**
 * Garage layout tiers from available CSS space, aspect ratio and viewport segments.
 * Never a device name: a folded cover display is simply a narrow portrait.
 */
export const GARAGE_LAYOUT_TIERS = [
  'desktop', 'ultrawide', 'tablet-landscape', 'tablet-portrait', 'mobile-landscape', 'mobile-portrait',
  'square', 'segmented',
] as const;
export type GarageLayoutTier = (typeof GARAGE_LAYOUT_TIERS)[number];
export type GarageNavPlacement = 'desktop' | 'dock' | 'catalog';
export interface GarageLayoutInput {
  width: number;
  height: number;
  /** `(pointer: coarse)`: touch-first docking only applies to touch screens. */
  coarse: boolean;
  fold: FoldableLayout | null;
}

const SHORT_LANDSCAPE_MAX_HEIGHT = 500;
const ULTRAWIDE_MIN_ASPECT = 2;
const ULTRAWIDE_MIN_WIDTH = 1800;
const DESKTOP_MIN_ASPECT = 1.5;
const DESKTOP_MIN_WIDTH = 1200;
const SQUARE_ASPECT = [0.8, 1.25] as const;
const SQUARE_MIN_SIDE = 600;
const TABLET_MIN_WIDTH = 600;

export function resolveGarageLayoutTier({ width, height, fold }: GarageLayoutInput): GarageLayoutTier {
  if (fold) return 'segmented';
  const aspect = width / height;
  if (aspect >= SQUARE_ASPECT[0] && aspect <= SQUARE_ASPECT[1] && Math.min(width, height) >= SQUARE_MIN_SIDE) return 'square';
  if (width > height) {
    if (height <= SHORT_LANDSCAPE_MAX_HEIGHT) return 'mobile-landscape';
    if (aspect >= ULTRAWIDE_MIN_ASPECT && width >= ULTRAWIDE_MIN_WIDTH) return 'ultrawide';
    if (aspect > DESKTOP_MIN_ASPECT && width >= DESKTOP_MIN_WIDTH) return 'desktop';
    return 'tablet-landscape';
  }
  return width >= TABLET_MIN_WIDTH ? 'tablet-portrait' : 'mobile-portrait';
}

const DESKTOP_DOCK = { minWidth: 1200, minHeight: 760 } as const;
const PORTRAIT_DOCK = { minWidth: 320, maxWidth: 550, minHeight: 560 } as const;

/** Where the six tabs live. One rule per placement so narrow screens never split between top and bottom. */
export function garageNavPlacement({ width, height, coarse, fold }: GarageLayoutInput): GarageNavPlacement {
  if (fold) return 'catalog';
  if (!coarse && width > height && width >= DESKTOP_DOCK.minWidth && height >= DESKTOP_DOCK.minHeight) return 'desktop';
  if (coarse && height > width && width >= PORTRAIT_DOCK.minWidth && width <= PORTRAIT_DOCK.maxWidth &&
      height >= PORTRAIT_DOCK.minHeight) return 'dock';
  return 'catalog';
}

/** Same pane roles as Home: the controls take the Home pane, the live car takes the scene pane. */
export function garageSegmentPanes(fold: FoldableLayout): { preview: FoldableRect; controls: FoldableRect } {
  const [first, second] = fold.segments;
  return fold.axis === 'vertical' ? { controls: first, preview: second } : { preview: first, controls: second };
}
