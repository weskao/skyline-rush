/** Garage brand contract. CSS mirrors these values in garage-design-tokens.css. */
export const GARAGE_BRAND = {
  base: '#08121c',
  panel: '#142431',
  action: '#ff8248',
  selection: '#6de6f4',
  ink: '#eaf4ff',
} as const;

/** Orange is reserved for primary actions; every selected tab or toggle uses this cyan treatment. */
export const GARAGE_SELECTION = {
  face: 'linear-gradient(155deg, #244a58, #152c40)',
  faceStops: ['#244a58', '#152c40'],
  ink: '#e3faff',
} as const;

/** Item state pills (Trial Shop and Collection) share these three tones. */
export const GARAGE_STATE_COLORS = {
  neutral: { ink: '#c9dae8', edge: '#7e98ad', face: '#142431' },
  trial: { ink: '#efdfff', edge: '#a88be0', face: '#241f3d' },
  owned: { ink: '#9bffe9', edge: '#3fd9b4', face: '#0e3b37' },
  /** Filled, so in use / equipped never reads like merely owned. */
  equipped: { ink: '#032a24', edge: '#7dffe6', face: '#1fcfae' },
} as const;

export type GarageStateTone = keyof typeof GARAGE_STATE_COLORS;

const channel = (value: number): number => {
  const unit = value / 255;
  return unit <= .04045 ? unit / 12.92 : ((unit + .055) / 1.055) ** 2.4;
};

const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map(start => channel(Number.parseInt(hex.slice(start, start + 2), 16)));
  return .2126 * r + .7152 * g + .0722 * b;
};

/** WCAG 2 contrast ratio between two #rrggbb colours. */
export function contrastRatio(first: string, second: string): number {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light + .05) / (dark + .05);
}
