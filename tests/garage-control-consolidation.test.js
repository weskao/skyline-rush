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

test('the four vehicle controls compact by the width of the stage column, so a fold pane keeps one row', () => {
  const controlsCss = read('src/garage-preview-controls.css');
  const narrowColumn = controlsCss.match(/@container \(width < 440px\) \{([\s\S]*?)\n\}/)?.[1] ?? '';
  assert.match(narrowColumn, /\.garage-door-toggle \.garage-door-label \{ display: none; \}/,
    'the door keeps its icon and switch; its name stays in aria-label and title');
  assert.match(narrowColumn, /\.garage-mode-controls \.garage-door-toggle \{[^}]*width: 44px/, 'the touch target stays 44px');
  assert.doesNotMatch(controlsCss, /@media \(max-width: 430px\) and \(orientation: portrait\) \{[^@]*garage-door-label/,
    'a viewport rule missed a 404px fold pane on a wide screen');
});

test('a short landscape Trial Shop reuses the tabletop pane header, so the offers get the height', () => {
  const storeCss = read('src/garage-studio-store.css');
  const shortPane = ':is(body[data-fold-axis="horizontal"] #garage-screen, #garage-screen[data-garage-layout="mobile-landscape"]).studio-redesign .wave3-demo-store';
  const rule = selector => new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`).exec(storeCss)?.[1] ?? '';
  assert.match(rule(`${shortPane} .demo-catalog::before`), /display: none/, 'the pressed category chip already names the shelf');
  assert.match(rule(`${shortPane} .demo-title h3`), /font-size: 23px/);
  assert.match(rule(`${shortPane} .demo-title p`), /display: none/);
  assert.match(rule(`${shortPane} .demo-header`), /padding-block: 6px/);
});

test('a wide stage header gives the car name its own full row, with finish and access as secondary text', () => {
  const wide = redesignCss.match(/@container \(width >= 600px\) \{([\s\S]*?)\n\}/)?.[1] ?? '';
  assert.match(wide, /\.garage-showroom-brief \{\s*grid-template: 'kicker details' 'name name' 'state disclaimer'/,
    'Stratosway R2 wrapped onto two lines beside the finish and access details at 1180x820');
});

test('an upright phone gives the title block and more of the screen to the stage', () => {
  const upright = mediaBodies(redesignCss, /^@media \(orientation: portrait\) and \(width <= 610px\)\s*$/);
  assert.ok(upright.some(body => /\.garage-studio-heading\s*\{\s*display:\s*none;?\s*\}/.test(body)),
    'the logo bar, tabs and Done already name the page');
  const stage = mediaBodies(redesignCss, /^@media \(orientation: portrait\) and \(width <= 650px\)\s*$/).join('\n');
  assert.match(stage, /\[data-studio-workspace="inspect"\]\)\s*\{\s*grid-template-rows:\s*minmax\(0, 56svh\)/,
    'Home keeps the car above a quarter of a 320×740 screen');
  assert.match(stage, /\.garage-layout\[data-studio-workspace="inspect"\]\s*\{\s*grid-template-rows:\s*minmax\(0, 62svh\)/,
    'Inspect keeps the car above a third of a 390×844 screen with two camera rows');
});

test('short landscape Studio puts the tabs beside the stage without floating controls on the car', () => {
  const tiny = mediaBodies(redesignCss, /\(orientation: landscape\) and \(height <= 390px\) and \(540px <= width <= 900px\)/).join('\n');
  assert.match(tiny, /grid-template: "heading heading" auto "stage catalog" minmax\(0, 1fr\) "stage categories" auto/);
  assert.match(tiny, /#garage-portrait-nav \.garage-section-nav \{[^}]*repeat\(auto-fit, minmax\(66px, 1fr\)\)/, 'the relocated tabs reflow before localized labels lose their space');
  assert.doesNotMatch(tiny, /position:\s*absolute|\.garage-showroom-brief\s*\{[^}]*display:\s*none/, 'the header stays in flow with a visible car name');
});
