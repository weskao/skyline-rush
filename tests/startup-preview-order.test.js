import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = name => readFileSync(new URL('../src/' + name, import.meta.url), 'utf8');

test('restore the selected 3D preview after asynchronous pack preparation and world creation', () => {
  const main = source('main.js');
  const prepare = main.indexOf('startup.prepareTrack(raceSelect.prepareStartupTrack)');
  const world = main.indexOf("world = createWorld($('#world')", prepare);
  const restore = main.indexOf('if (raceSelect.isUpcomingSelected()) showTracks();', world);
  assert.ok(prepare >= 0 && world > prepare && restore > world, 'the restored preview must use the initialized World');
  assert.doesNotMatch(source('race-select-ui.ts'), /if \(upcomingSelection\) requestAnimationFrame\(showTracks\)/, 'an animation frame during a download cannot establish world readiness');
});
