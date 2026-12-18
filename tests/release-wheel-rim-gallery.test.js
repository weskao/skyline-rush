import test from 'node:test';
import assert from 'node:assert/strict';
import { RELEASE_NOTES, releaseImage, releaseText } from '../src/release-notes.ts';
import { WHEEL_RIMS } from '../src/wheel-rim-catalog.ts';

test('wheel rim announcement shows each actual catalog finish as its own bilingual still', () => {
  const highlight = RELEASE_NOTES.flatMap(release => release.highlights).find(item => item.id === 'wheel-rims');
  assert.ok(highlight, 'find the authored wheel rim announcement');
  assert.equal(highlight.gallery?.length, 5, 'show five individually identifiable pictures');
  for (const locale of ['en', 'zh-TW']) {
    assert.deepEqual(highlight.gallery.map(item => [item.id, releaseText(item.title, locale), releaseImage(item.image, locale)]),
      WHEEL_RIMS.map(rim => [rim.id, rim.name[locale], 'feature-assets/wheel-rims/' + rim.file + '.webp']));
  }
});
