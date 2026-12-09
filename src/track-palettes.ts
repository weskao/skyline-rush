import type { MeshStandardMaterial } from 'three';
import { COAST_PALETTE } from './coast-visuals.ts';
import { WORLD_THEMES } from './world-tour-scene.js';

export const TRACK_PALETTES = {
  coast: COAST_PALETTE,
  neon: { top: '#040a20', horizon: '#263057', fog: '#18223f', rock: '#182039', road: '#101c2e', ground: '#080e21', rail: '#ff52bf', sun: '#96b7ff', warmth: 0 },
  canyon: { top: '#458bab', horizon: '#f5c58c', fog: '#c99c79', rock: '#a15339', road: '#51453b', ground: '#a76e46', rail: '#ffc36f', sun: '#ffdfaa', warmth: .6 },
  aurora: { top: '#051b31', horizon: '#337064', fog: '#234d5b', rock: '#9cb9c7', road: '#293d50', ground: '#b3cad3', rail: '#78ffd1', sun: '#b9ddff', warmth: 0 },
  spiral: { top: '#050b25', horizon: '#55348c', fog: '#302657', rock: '#29345b', road: '#111827', ground: '#161d49', rail: '#00e5ff', sun: '#a855f7', warmth: 0 },
  'harbor-circuit': { top: '#477d98', horizon: '#e6c6a1', fog: '#a4c0bd', rock: '#587b70', road: '#263941', ground: '#537d70', rail: '#eea966', sun: '#ffe3ba', warmth: .35 },
  // Same night palette as the Frostbite showroom: cobalt fog, moonlight, cyan crystal glow.
  // Night storm city, same palette as the Stormline showroom: midnight fog, wet asphalt, cyan rails, magenta glow.
  'stormline-megacity': { top: '#050a1c', horizon: '#3a2466', fog: '#141c38', rock: '#1b2541', road: '#11182a', ground: '#080f24', rail: '#2cc9ea', sun: '#b48cff', warmth: 0 },
  'volcanic-crown': { top: '#1b0c12', horizon: '#6a2821', fog: '#462024', rock: '#332328', road: '#29252a', ground: '#24161a', rail: '#ff723d', sun: '#ffc58e', warmth: .7 },
  'monsoon-ruins': { top: '#0b1e1c', horizon: '#55796a', fog: '#385d4b', rock: '#5d6b5c', road: '#514c3a', ground: '#244e36', rail: '#84d4c2', sun: '#c8e4bc', warmth: .2 },
  'frostbite-canyon': { top: '#071433', horizon: '#1d4f7a', fog: '#24476e', rock: '#8fb0cc', road: '#4d6b91', ground: '#bcd4ee', rail: '#3fe3ff', sun: '#7fb6ff', warmth: 0 },
  // Sunset and amber dust follow the Dune preview; the real road/chasm are streamed in world coordinates.
  'dune-tempest': { top: '#3b2545', horizon: '#e9a16e', fog: '#b57e62', rock: '#965838', road: '#d4a064', ground: '#d99445', rail: '#f4c78e', sun: '#ffd397', warmth: .65 },
  // Skyfall's floating-island race uses its own cool cloud-sea palette, never a World Tour theme.
  'skyfall-archipelago': { top: '#1f3656', horizon: '#a2b9c4', fog: '#758c9d', rock: '#64727c', road: '#7d7b6e', ground: '#5d7782', rail: '#c8cbbe', sun: '#dceaf0', warmth: .08 },
  ...WORLD_THEMES,
};

/** Keep every legacy track's material values isolated across course switching. */
export function applyTrackSurfaceStyle(trackId: string, road: MeshStandardMaterial,
  buildings: MeshStandardMaterial, roadColor: string): void {
  road.color.set(roadColor);
  // Neon remains rain-slick, while Canyon/Aurora stay physically matte.
  // Retain Phase 2 Coast values and leave the five World Tour tiers unchanged.
  road.roughness = trackId === 'neon' ? .4 : trackId === 'coast' ? .91
    : trackId === 'canyon' ? .86 : trackId === 'aurora' ? .74 : .5;
  road.metalness = trackId === 'neon' ? .08 : trackId === 'coast' ? .025
    : trackId === 'canyon' ? .025 : trackId === 'aurora' ? .035 : .3;
  buildings.roughness = trackId === 'coast' ? .84 : trackId === 'neon' ? .46
    : trackId === 'canyon' ? .92 : trackId === 'aurora' ? .82 : .38;
  buildings.metalness = trackId === 'coast' ? .055 : trackId === 'neon' ? .24
    : trackId === 'canyon' ? .025 : trackId === 'aurora' ? .04 : .5;
}

/** Sun-bleached mineral concrete on Canyon; retain the original shared curb elsewhere. */
export const classicCurbTint = (trackId: string): string => trackId === 'canyon' ? '#8c7160' : '#2b4359';
