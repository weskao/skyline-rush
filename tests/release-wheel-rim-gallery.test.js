import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RELEASE_NOTES, releaseImage, releaseText } from '../src/release-notes.ts';
import { WHEEL_RIMS } from '../src/wheel-rim-catalog.ts';

test('wheel rim announcement shows each actual catalog finish as its own bilingual still', () => {
  const highlight = RELEASE_NOTES.flatMap(release => release.highlights).find(item => item.id === 'wheel-rims');
  assert.ok(highlight, 'find the authored wheel rim announcement');
  assert.equal(highlight.gallery?.length, 5, 'show five individually identifiable pictures');
  for (const locale of ['en', 'zh-TW']) {
    assert.deepEqual(highlight.gallery.map(item => [item.id, releaseText(item.title, locale), releaseImage(item.image, locale)]),
      WHEEL_RIMS.map(rim => [rim.file, rim.name[locale], 'whats-new/wheel-rims/' + rim.file + '.webp']));
  }
  for (const { file, id } of WHEEL_RIMS) {
    const bytes = path => readFileSync(new URL(`../public/${path}/${file}.webp`, import.meta.url));
    assert.deepEqual(bytes('whats-new/wheel-rims'), bytes('feature-assets/wheel-rims'), file);
    assert.ok(!JSON.stringify(highlight).includes(id), 'published card does not expose locked studio IDs');
  }
});
