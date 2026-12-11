/** Shared art data; each surface owns its own markup, sizing and loading fallback. */
export const SKYLINE_EMBLEM_PATH = 'M4 27 18 5h13L17 27H4Zm9 6h16';
export function skylineWordmarkUrl(layout: 'wide' | 'stacked', base = import.meta.env.BASE_URL): string {
  return base + 'feature-assets/brand/skyline-rush-' + layout + '.svg';
}
