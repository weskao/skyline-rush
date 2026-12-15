import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const ART_DIR = new URL('../public/feature-assets/mobile-controls-hud/raster/', import.meta.url);
const LIVE_NITRO_BLOB = '05b5be2963fc5707f7a24ffa885e6f557b5d5611';

function webpDimensions(bytes) {
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
  const type = bytes.toString('ascii', 12, 16);
  if (type === 'VP8X') {
    return [
      1 + bytes.readUIntLE(24, 3),
      1 + bytes.readUIntLE(27, 3),
    ];
  }
  if (type === 'VP8L') {
    assert.equal(bytes[20], 0x2f);
    return [
      1 + bytes[21] + ((bytes[22] & 0x3f) << 8),
      1 + (bytes[22] >> 6) + (bytes[23] << 2) + ((bytes[24] & 15) << 10),
    ];
  }
  assert.fail('Unexpected WebP compression format: ' + type);
}

test('the in-race NITRO emblem retains its original WebP and canvas', () => {
  const bytes = readFileSync(new URL('hud-nitro@3x.webp', ART_DIR));
  const sha = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
  assert.equal(sha, LIVE_NITRO_BLOB);
  assert.deepEqual(webpDimensions(bytes), [216,216]);
});
