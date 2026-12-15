import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

// Decoded size of a WebP from its header: VP8X canvas, lossless VP8L or lossy VP8.
function webpSize(bytes) {
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
  const kind = bytes.toString('ascii', 12, 16);
  if (kind === 'VP8X') return [bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1];
  if (kind === 'VP8L') { const bits = bytes.readUInt32LE(21); return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1]; }
  assert.equal(kind, 'VP8 ');
  return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
}

test('Display settings no longer render or wire up the source artwork gallery', () => {
  const source = name => new URL('../src/' + name, import.meta.url);
  assert.doesNotMatch(readFileSync(source('SettingsPanel.vue'), 'utf8'), /HudSourceArtwork/);
  assert.doesNotMatch(readFileSync(source('controls-panels-ui.ts'), 'utf8'), /hud-3x-source-gallery/);
  assert.doesNotMatch(readFileSync(source('locales/hud-settings.ts'), 'utf8'), /hudArt\./);
  assert.equal(existsSync(source('HudSourceArtwork.vue')), false);
});

test('only the shared live NITRO raster remains and retains its native 3× size', () => {
  const dir = new URL('../public/feature-assets/mobile-controls-hud/raster/', import.meta.url);
  assert.deepEqual(readdirSync(dir).sort(), ['hud-nitro@3x.webp']);
  assert.deepEqual(webpSize(readFileSync(new URL('hud-nitro@3x.webp',dir))), [216,216]);
  const meter = readFileSync(new URL('../src/race-nitro-meter.ts', import.meta.url), 'utf8');
  assert.match(meter, /raster\/hud-nitro@3x\.webp/);
});
