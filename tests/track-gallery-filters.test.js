import test from 'node:test';
import assert from 'node:assert/strict';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { UPCOMING_TRACKS } from '../src/upcoming-tracks.ts';
import { matchesTrackGalleryFilter, TRACK_GALLERY_FILTERS } from '../src/track-gallery-filters.ts';

test('every real gallery card appears in All and exactly one environment view', () => {
  const ids = [...Object.keys(RACE_TRACKS), ...Object.keys(UPCOMING_TRACKS)];
  for (const id of ids) {
    assert.ok(matchesTrackGalleryFilter(id, 'all'));
    assert.equal(TRACK_GALLERY_FILTERS.slice(1).filter(filter => matchesTrackGalleryFilter(id, filter)).length, 1, id);
  }
  assert.ok(TRACK_GALLERY_FILTERS.every(filter => ids.some(id => matchesTrackGalleryFilter(id, filter))));
});
