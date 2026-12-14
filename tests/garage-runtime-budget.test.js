import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

// Guards from the overhaul brief, section 14: concept boards stay documentation, thumbnails load lazily,
// and switching Garage tabs never builds a second 3D renderer.
const root = new URL('../', import.meta.url).pathname;
const walk = dir => readdirSync(join(root, dir)).flatMap(name => {
  const path = join(dir, name);
  return statSync(join(root, path)).isDirectory() ? walk(path) : [path];
});
const read = path => readFileSync(join(root, path), 'utf8');

test('runtime code and public assets never ship the full-screen concept boards', () => {
  const sources = [...walk('src'), 'index.html'].filter(path => /\.(ts|js|vue|css|html)$/.test(path));
  for (const path of sources) {
    assert.doesNotMatch(read(path), /garage-brand-consistent-overhaul|motorsport-ui-overhaul\/concept-art/, path);
  }
  // Compare bytes, not names: a board copied into public/ under any name would still ship.
  const boards = walk('docs/designs/motorsport-ui-overhaul/concept-art/garage-brand-consistent-overhaul')
    .filter(path => path.endsWith('.webp'));
  assert.equal(boards.length, 113);
  const digest = path => createHash('sha256').update(readFileSync(join(root, path))).digest('hex');
  const boardSizes = new Map(boards.map(path => [statSync(join(root, path)).size, path]));
  const boardHashes = new Set(boards.map(digest));
  const shipped = walk('public').filter(path => boardSizes.has(statSync(join(root, path)).size) && boardHashes.has(digest(path)));
  assert.deepEqual(shipped, []);
});

test('Garage card art and collectible icons load lazily and decode off the main thread', () => {
  assert.match(read('src/GarageArtworkImage.vue'), /loading: 'lazy'/);
  assert.match(read('src/GarageArtworkImage.vue'), /decoding="async"/);
  assert.match(read('src/CollectibleIcon.vue'), /loading="lazy" decoding="async"/);
});

test('Garage tab components reuse the one game renderer instead of creating their own', () => {
  const panels = walk('src').filter(path => /^src\/(Garage|Wave3Demo)[\w]*\.vue$/.test(path));
  assert.ok(panels.length >= 10);
  for (const path of panels) assert.doesNotMatch(read(path), /new THREE\.WebGLRenderer|WebGLRenderer\(/, path);
});
