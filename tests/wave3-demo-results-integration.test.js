import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('leaving results invalidates pending receipt and removes the owned reward card before another finish', async () => {
  const source = readFileSync(new URL('../src/wave3-demo-results-integration.ts', import.meta.url), 'utf8');
  const code = source.split('\n').filter(line => !line.startsWith('import ')).join('\n')
    .replaceAll('export ', '').replace('shownRace: object | undefined', 'shownRace')
    .replace('race: { mode: string }, locale: string): Promise<void>', 'race, locale)')
    .replaceAll('<HTMLElement>', '').replace('clearWave3DemoResults(): void', 'clearWave3DemoResults()');
  let card, mounts = 0, removals = 0;
  const container = { querySelector: () => card };
  const doc = { querySelector: () => container, body: { dataset: { phase: 'finished' } } };
  const requests = [];
  const make = new Function('document', 'getWave3DemoReceipt', 'mountWave3DemoResults', 'unmountWave3DemoResults', 'wave3DemoArtUrl',
    code + '\nreturn { render: renderWave3DemoResults, clear: typeof clearWave3DemoResults === "function" ? clearWave3DemoResults : () => {} };');
  const session = make(doc, () => new Promise(resolve => requests.push(resolve)),
    () => { card = { hidden: false }; mounts++; }, () => { if (card) { removals++; card = undefined; } }, () => '');
  const receipt = { snapshot: { mode: 'local-demo' } }, first = { mode: 'classic' }, second = { mode: 'time' };
  const initial = session.render(first, 'en'); requests.shift()(receipt); await initial;
  assert.equal(mounts, 1);
  const pending = session.render(first, 'zh-TW');
  doc.body.dataset.phase = 'ready'; session.clear();
  assert.equal(card, undefined);
  doc.body.dataset.phase = 'finished';
  requests.shift()(receipt); await pending;
  assert.equal(mounts, 1, 'old receipt cannot mount during the next finished phase');
  const next = session.render(second, 'en'); requests.shift()(receipt); await next;
  assert.equal(mounts, 2);
  assert.equal(removals, 1);
});
