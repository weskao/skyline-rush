import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const manifest = JSON.parse(readFileSync(new URL('../docs/designs/3x-asset-library/motorsport-controls/manifest.json', import.meta.url), 'utf8'));
const directory = new URL('../public/feature-assets/motorsport-icons/', import.meta.url);
test('new game icons are exactly transparent 3× WebP assets, without extra runtime files', () => {
  const expected = manifest.icons.map(icon => icon.id + '@3x.webp').sort();
  assert.equal(expected.length, 32);
  assert.equal(new Set(expected).size, 32);
  assert.deepEqual(readdirSync(directory).sort(), expected);
  for (const icon of manifest.icons) {
    const bytes = readFileSync(new URL(icon.id + '@3x.webp', directory));
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', icon.id);
    assert.equal(bytes.toString('ascii', 8, 16), 'WEBPVP8X', icon.id);
    assert.ok(bytes[20] & 0x10, icon.id + ' must carry alpha');
    const w = bytes.readUIntLE(24, 3) + 1;
    const h = bytes.readUIntLE(27, 3) + 1;
    assert.deepEqual([w, h], [icon.pixelWidth, icon.pixelHeight], icon.id);
    assert.deepEqual([w, h], [icon.cssPixels * 3, icon.cssPixels * 3], icon.id);
  }
});
