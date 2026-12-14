/**
 * One semantic icon per Garage destination or category, reused by the tab bar,
 * the Trial Shop and the Trial Collection so the same thing never shows two icons.
 * Only approved 3x raster assets; never SVG, emoji or art cropped from a concept board.
 */
export type GarageIconSet = 'motorsport' | 'collectible';
export type GarageIcon = Readonly<{ set: GarageIconSet; name: string }>;

const motorsport = (name: string): GarageIcon => Object.freeze({ set: 'motorsport', name });
const collectible = (name: string): GarageIcon => Object.freeze({ set: 'collectible', name });

export const GARAGE_ICONS = Object.freeze({
  'nav:cars': motorsport('cars'),
  'nav:paints': motorsport('paints'),
  'nav:effects': motorsport('effects'),
  'nav:missions': motorsport('missions'),
  'nav:store': motorsport('store'),
  'nav:collection': motorsport('collection'),
  // "All" is the whole shop, so it carries the shop's own tab icon.
  'shop:all': motorsport('store'),
  'shop:thruster': collectible('equipment'),
  'shop:airflow': collectible('airflow'),
  'shop:nitro-trail': collectible('nitro'),
  'shop:launch-flare': collectible('launch'),
  'shop:drift-trail': collectible('drift'),
  'shop:wheel-rims': motorsport('wheel'),
  'shop:open-collection': motorsport('collection'),
  'collection:open-store': motorsport('store'),
} satisfies Record<string, GarageIcon>);

export type GarageIconId = keyof typeof GARAGE_ICONS;

const FOLDERS: Record<GarageIconSet, string> = {
  motorsport: 'feature-assets/motorsport-icons',
  collectible: 'feature-assets/collectible-ui',
};

/** Path relative to the public root; callers prefix `import.meta.env.BASE_URL`. */
export const garageIconPath = (icon: GarageIcon): string => `${FOLDERS[icon.set]}/${icon.name}@3x.webp`;
