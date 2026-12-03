import test from 'node:test';
import assert from 'node:assert/strict';
import { detailedTrackLook } from '../src/track-look.ts';
import { trackAssetPack } from '../src/track-asset-packs.ts';
import { WORLD_THEMES } from '../src/world-tour-scene.js';
import { HERO_PREVIEWS } from '../src/track-preview.ts';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { isRaining } from '../src/board-effects.ts';

test('Tokyo rains by default and streams its Blender models and wet asphalt at Medium and above', () => {
  assert.equal(detailedTrackLook('tokyo', 'low'), undefined);
  assert.equal(isRaining('track', 'tokyo'), true);
  assert.equal(isRaining('day', 'tokyo'), false);
  assert.equal(detailedTrackLook('tokyo', 'medium')?.landmarks, 'tokyo-afterdark');
  const low = trackAssetPack('tokyo', 'low').assets;
  const medium = trackAssetPack('tokyo', 'medium').assets;
  assert.ok(medium.some(asset => asset.url === 'models/tokyo-afterdark/tokyo-afterdark.glb' && asset.sha256.length === 64));
  assert.equal(medium.filter(asset => asset.url.includes('/neon-asphalt/')).length, 3);
  assert.equal(low.length, 1);
});

test('Tokyo presents an open-air crossing before the tunnel and frames its tower on the finish boulevard', () => {
  const landmarks = WORLD_THEMES.tokyo.landmarks;
  const crossing = landmarks.find(landmark => landmark.kind === 'crossing');
  const tower = landmarks.find(landmark => landmark.kind === 'tower');
  assert.ok(crossing.at < RACE_TRACKS.tokyo.sections[0].from - 40);
  assert.ok(tower.at > 9500 && tower.at < RACE_TRACKS.tokyo.length);
  assert.ok(tower.at - HERO_PREVIEWS.tokyo.distance >= 300);
  assert.ok(tower.at - HERO_PREVIEWS.tokyo.distance <= 600);
});
