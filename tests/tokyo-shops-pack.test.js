import assert from 'node:assert/strict';
import test from 'node:test';
import { trackAssetPack } from '../src/track-asset-packs.ts';

const filename = 'models/tokyo-shops/tokyo-shops.glb';

test('only Tokyo Medium and above include the shops in the downloadable track pack', () => {
  const includes = (id, quality, ultra) => trackAssetPack(id, quality, ultra).assets.some(asset => asset.url === filename);
  assert.equal(includes('tokyo', 'low'), false);
  assert.equal(includes('tokyo', 'medium'), true);
  assert.equal(includes('tokyo', 'high'), true);
  assert.equal(includes('tokyo', 'high', true), true);
  assert.equal(includes('neon', 'high'), false);
});
