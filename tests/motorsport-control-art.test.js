import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const manifest = JSON.parse(readFileSync(new URL('../docs/designs/3x-asset-library/motorsport-controls/manifest.json', import.meta.url), 'utf8'));
const secondary = JSON.parse(readFileSync(new URL('../docs/designs/3x-asset-library/motorsport-secondary-actions/manifest.json', import.meta.url), 'utf8'));
const header = JSON.parse(readFileSync(new URL('../docs/designs/3x-asset-library/garage-header-icons/manifest.json', import.meta.url), 'utf8'));
const root = new URL('../', import.meta.url);
/** Size and alpha from either the extended (VP8X) or the simple lossless (VP8L) WebP header. */
function webpInfo(bytes) {
  const format = bytes.toString('ascii', 12, 16);
  if (format === 'VP8X') return { alpha: Boolean(bytes[20] & 0x10), w: bytes.readUIntLE(24, 3) + 1, h: bytes.readUIntLE(27, 3) + 1 };
  assert.equal(format, 'VP8L');
  assert.equal(bytes[20], 0x2f, 'VP8L signature');
  const bits = bytes.readUInt32LE(21);
  assert.equal(bits >>> 29, 0, 'VP8L version');
  return { alpha: Boolean((bits >>> 28) & 1), w: (bits & 0x3fff) + 1, h: ((bits >>> 14) & 0x3fff) + 1 };
}
const directory = new URL('../public/feature-assets/motorsport-icons/', import.meta.url);
test('new game icons are exactly transparent 3× WebP assets, without extra runtime files', () => {
  assert.equal(manifest.icons.length, 35);
  assert.deepEqual(secondary.assets.map(asset => asset.name).sort(), ['sync', 'touch-layout']);
  assert.deepEqual(header.assets.map(asset => asset.name).sort(), ['panel-finish', 'panel-menu']);
  const all = [...manifest.icons, ...[...secondary.assets, ...header.assets].map(asset => ({
    id: asset.name, cssPixels: asset.cssPixels, pixelWidth: asset.cssPixels * 3, pixelHeight: asset.cssPixels * 3,
  }))];
  const expected = all.map(icon => icon.id + '@3x.webp').sort();
  assert.equal(new Set(expected).size, expected.length);
  assert.deepEqual(readdirSync(directory).sort(), expected);
  for (const icon of all) {
    const bytes = readFileSync(new URL(icon.id + '@3x.webp', directory));
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', icon.id);
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', icon.id);
    const { alpha, w, h } = webpInfo(bytes);
    assert.ok(alpha, icon.id + ' must carry alpha');
    assert.deepEqual([w, h], [icon.pixelWidth, icon.pixelHeight], icon.id);
    assert.deepEqual([w, h], [icon.cssPixels * 3, icon.cssPixels * 3], icon.id);
  }
});

test('promoted action art keeps its recorded native original and runtime bytes', () => {
  const sha = path => createHash('sha256').update(readFileSync(new URL(path, root))).digest('hex');
  for (const asset of secondary.assets) {
    assert.equal(sha(asset.sourceOriginal), asset.sourceSha256, asset.name);
    assert.equal(sha(asset.runtime), asset.runtimeSha256, asset.name);
    const png = readFileSync(new URL(asset.master, root));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [asset.cssPixels * 3, asset.cssPixels * 3], asset.name);
  }
});

test('Garage header glyphs keep their recorded transparent master and runtime bytes', () => {
  const sha = path => createHash('sha256').update(readFileSync(new URL(path, root))).digest('hex');
  for (const asset of header.assets) {
    assert.equal(sha(asset.master), asset.masterSha256, asset.name);
    assert.equal(sha(asset.runtime), asset.runtimeSha256, asset.name);
    const png = readFileSync(new URL(asset.master, root));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [asset.cssPixels * 3, asset.cssPixels * 3], asset.name);
    assert.equal(png[25], 6, asset.name + ' master must be RGBA');
  }
});
