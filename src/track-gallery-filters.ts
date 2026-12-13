/** Gallery-only scene families. These never alter playability, installs, or track IDs. */
export const TRACK_GALLERY_FILTERS = ['all', 'city', 'coast', 'mountain', 'desert', 'special'] as const;
export type TrackGalleryFilter = typeof TRACK_GALLERY_FILTERS[number];
const families: Readonly<Record<string, Exclude<TrackGalleryFilter, 'all'>>> = {
  coast: 'coast', coastal: 'coast',
  neon: 'city', taipei: 'city', tokyo: 'city', 'stormline-megacity': 'city',
  aurora: 'mountain', alpine: 'mountain', 'frostbite-canyon': 'mountain',
  canyon: 'desert', 'dune-tempest': 'desert',
  spiral: 'special', cosmic: 'special', 'monsoon-ruins': 'special',
  'skyfall-archipelago': 'special', 'volcanic-crown': 'special',
};
export const matchesTrackGalleryFilter = (id: string, filter: TrackGalleryFilter): boolean =>
  filter === 'all' || families[id] === filter;
