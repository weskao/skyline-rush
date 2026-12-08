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
  assert.equal(detailedTrackLook('tokyo', 'medium')?.props, 'tokyo-yatai');
  assert.equal(detailedTrackLook('tokyo', 'low')?.props, undefined, 'Low loads no kit GLB');
  const low = trackAssetPack('tokyo', 'low').assets;
  const medium = trackAssetPack('tokyo', 'medium').assets;
  assert.ok(medium.some(asset => asset.url === 'models/tokyo-afterdark/tokyo-afterdark.glb' && asset.sha256.length === 64));
  assert.equal(medium.filter(asset => asset.url.includes('/neon-asphalt/')).length, 3);
  assert.deepEqual(low.map(asset => asset.url).sort(), [
    'materials/tokyo-road-decals/markings.webp', 'materials/tokyo-road-signs/faces.webp', 'track-teasers/tokyo.jpg',
  ]);
  assert.ok(low.reduce((bytes, asset) => bytes + asset.bytes, 0) <= 110_000, 'Low downloads only the compact road art');
});

test('Tokyo presents an open-air crossing and frames its tower between 30% and 50% of the course', () => {
  const landmarks = WORLD_THEMES.tokyo.landmarks;
  const crossing = landmarks.find(landmark => landmark.kind === 'crossing');
  const tower = landmarks.find(landmark => landmark.kind === 'tower');
  assert.ok(crossing.at < RACE_TRACKS.tokyo.sections[0].from - 40);
  const progress = tower.at / RACE_TRACKS.tokyo.length;
  assert.ok(progress >= .3 && progress <= .5, `Tower placement is at ${(progress * 100).toFixed(1)}% of the course`);
  assert.ok(tower.at - HERO_PREVIEWS.tokyo.distance >= 300);
  assert.ok(tower.at - HERO_PREVIEWS.tokyo.distance <= 600);
});
