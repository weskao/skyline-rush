import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { crc32 } from 'node:zlib';

const root = new URL('../docs/cinematics/storyboards/', import.meta.url);
const names = [
  'awakening', 'wheel-detail', 'vehicle-reveal', 'orbital-camera', 'launch', 'tokyo-night',
  'drift', 'nitro', 'rocket-flight', 'skyline-reveal', 'logo-reveal', 'main-menu',
  'menu-to-garage', 'vehicle-selection', 'track-selection', 'race-preparation',
  'starting-grid', 'race-countdown', 'gameplay-handoff', 'finish-line', 'post-race', 'return-to-menu',
];
const frames = names.map((name, i) => `${String(i + 1).padStart(2, '0')}-${name}.png`);
const sheets = ['opening-storyboard.png', 'transition-storyboard.png'];

function png(filename) {
  const data = readFileSync(new URL(filename, root));
  assert.equal(data.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', filename);
  let position = 8, width, height, payload = 0, finished = false;
  while (position + 12 <= data.length && !finished) {
    const length = data.readUInt32BE(position), end = position + length + 12;
    assert.ok(end <= data.length, `${filename} has a truncated PNG chunk`);
    const type = data.toString('ascii', position + 4, position + 8);
    assert.equal(crc32(data.subarray(position + 4, end - 4)), data.readUInt32BE(end - 4), `${filename}: invalid ${type} checksum`);
    if (position === 8) {
      assert.equal(type, 'IHDR', filename);
      assert.equal(length, 13, filename);
      width = data.readUInt32BE(position + 8);
      height = data.readUInt32BE(position + 12);
    }
    if (type === 'IDAT') payload += length;
    if (type === 'IEND') {
      assert.equal(length, 0, filename);
      finished = true;
    }
    position = end;
  }
  assert.ok(width && height && payload && finished && position === data.length, `${filename}: incomplete PNG`);
  return { width, height };
}

test('the storyboard directory contains exactly 22 shot PNGs and two combined PNGs', () => {
  assert.deepEqual(readdirSync(root).filter(name => name.endsWith('.png')).sort(), [...frames, ...sheets].sort());
});

test('the numbered shot PNGs are complete 16:9 images', () => {
  for (const file of frames) {
    const { width, height } = png(file);
    assert.equal(width * 9, height * 16, file);
  }
});

test('the two combined sheets are complete PNG images', () => {
  for (const file of sheets) png(file);
});

test('all storyboard assets are embedded in the shot notes', () => {
  const readme = readFileSync(new URL('../docs/cinematics/storyboards/README.md', import.meta.url), 'utf8');
  for (const file of [...frames, ...sheets]) assert.ok(readme.includes(`](./${file})`) && readme.split('\n').some(line => line.includes('![') && line.includes(`](./${file})`)), file);
});
