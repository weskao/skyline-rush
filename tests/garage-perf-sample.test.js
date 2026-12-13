import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('`make garage-perf` runs the Garage interaction sample on a fresh build, one worker, three rounds by default', () => {
  const make = read('Makefile');
  assert.match(make, /^\.PHONY:.* garage-perf\b/m);
  const target = make.slice(make.indexOf('garage-perf: node_modules'), make.indexOf('\n\n', make.indexOf('garage-perf: node_modules')));
  assert.match(target, /node scripts\/build-garage-browser\.mjs/);
  assert.match(target, /GARAGE_PERF=1 pnpm exec playwright test tests\/garage-interaction-perf-browser\.spec\.js --workers=1 --repeat-each=\$\(or \$\(ROUNDS\),3\)/);
});

test('the sample is opt-in, so `make garage-qa` skips it, and covers the six tabs, Trial Shop scroll and a 6x phone', () => {
  const spec = read('tests/garage-interaction-perf-browser.spec.js');
  assert.match(spec, /test\.skip\(!process\.env\.GARAGE_PERF/);
  assert.match(spec, /const TABS = \['cars', 'paints', 'effects', 'missions', 'store', 'collection'\];/);
  assert.match(spec, /name: 'phone', viewport: \{ width: 412, height: 915 \}, mobile: true, cpu: 6/);
  assert.match(spec, /Emulation\.setCPUThrottlingRate/);
  assert.match(spec, /type: 'longtask'/);
  assert.match(spec, /usedJSHeapSize/);
  assert.match(spec, /page\.mouse\.wheel\(0, 600\)/);
});
