import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const panel = read('src/GaragePanel.vue');
const garageUi = read('src/garage-ui.ts');
const redesignCss = read('src/garage-studio-redesign.css');

/** Bodies of every top-level @media block whose query matches. */
const mediaBodies = (css, query) => {
  const bodies = [];
  for (let at = css.indexOf('@media'); at !== -1; at = css.indexOf('@media', at + 1)) {
    const open = css.indexOf('{', at);
    if (!query.test(css.slice(at, open))) continue;
    let depth = 0, end = open;
    for (; end < css.length; end++) {
      if (css[end] === '{') depth++;
      else if (css[end] === '}' && --depth === 0) break;
    }
    bodies.push(css.slice(open + 1, end));
  }
  return bodies;
};

test('Studio drops the rotate buttons that repeat the angle stepper, drag and arrow keys', () => {
  for (const id of ['garage-rotate-left', 'garage-rotate-right']) {
    assert.ok(!panel.includes(`id="${id}"`), `${id} duplicates the angle stepper`);
    assert.ok(!garageUi.includes(`#${id}`), `${id} has no handler left to bind`);
  }
  for (const id of ['garage-angle-prev', 'garage-angle-next', 'garage-zoom-in', 'garage-zoom-out', 'garage-reset', 'garage-auto-rotate'])
    assert.ok(panel.includes(`id="${id}"`), `${id} stays in the one camera row`);
  assert.match(panel, /aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown \+ -"/,
    'the stage still rotates from the keyboard');
});

test('short landscape gives the section heading row to the 3D stage and its mode controls', () => {
  const short = mediaBodies(redesignCss, /height <= 525px/);
  assert.ok(short.length > 0, 'short landscape rules exist');
  assert.ok(short.some(body => /\.garage-studio-heading\s*\{\s*display:\s*none;?\s*\}/.test(body)),
    'the bottom tabs and the Done button already name the section and mode');
  for (const body of short)
    assert.doesNotMatch(body, /\.garage-studio-heading(?:\s+h3)?\s*\{[^}]*(display:\s*flex|font-size)/,
      'no later short-landscape rule brings the heading back');
});

test('Trial Shop cards offer Redeem only when it can be pressed; otherwise the shortfall says why', () => {
  const store = read('src/Wave3DemoStore.vue');
  const card = store.slice(store.indexOf('class="demo-catalog"'));
  const redeem = card.match(/<StoreActionButton[^>]*class="demo-item-redeem[^>]*>/)?.[0] ?? '';
  assert.ok(redeem, 'ready cards keep their one-tap Redeem');
  assert.match(redeem, /v-if="redemptionState\(item\.id\) === 'ready'"/,
    'a disabled Redeem beside "Need 5 more" repeated the shortfall');
  assert.match(card, /<Wave3DemoShortfall v-else :currency="item\.currency"/, 'the shortfall still explains a locked card');
});
