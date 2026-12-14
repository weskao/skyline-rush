import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const store = readFileSync(new URL('../src/wave3-demo-store.css', import.meta.url), 'utf8');
const after = (marker, from = 0) => store.slice(store.indexOf(marker, from));

test('wide Trial Shop categories read as one divided list with a full cyan plate for the selection', () => {
  const wide = after('@container (min-width: 730px) {\n  .demo-showroom { grid-template-columns: minmax(110px, 16%)');
  assert.match(wide, /\.demo-filters \{[^}]*gap: 0;/);
  assert.match(wide, /\.demo-filters button \{[^}]*border-color: transparent;[^}]*border-block-end-color: #2f5a7066;[^}]*border-radius: 2px 8px 2px 8px;/);
  assert.match(wide, /\.demo-filters button\[aria-pressed="true"\] \{[^}]*border-color: var\(--garage-select-edge\);[^}]*box-shadow: var\(--garage-select-rail\), var\(--garage-select-glow\);/);
  assert.doesNotMatch(wide.slice(0, wide.indexOf('}\n@media')), /box-shadow: inset 3px 0 var\(--garage-select-edge\)/, 'no thin left rail only');
});

test('landscape phones put the categories in a side column so the offers keep the short screen height', () => {
  const landscape = after('@media (max-height: 500px) and (orientation: landscape) {\n  .demo-checkout, .demo-filters { position: static; }');
  const block = landscape.slice(0, landscape.indexOf('\n}\n') + 3);
  assert.match(block, /@container \(min-width: 560px\) \{[^@]*grid-template-columns: minmax\(118px, 22%\) minmax\(0, 1fr\) minmax\(148px, 30%\);/);
  assert.match(block, /grid-template-areas: 'filters catalog checkout';/);
  assert.match(block, /@container \(min-width: 560px\) \{[^@]*\.demo-filters \{[^}]*grid-template-columns: minmax\(0, 1fr\);[^}]*gap: 0;/);
  assert.match(block, /@container \(min-width: 560px\) \{[^@]*\.demo-filters button \{[^}]*min-height: 44px;[^}]*text-align: start;/);
  // Narrower landscape storefronts keep the existing two-row category grid above the offers.
  assert.match(block, /@container \(min-width: 410px\) and \(max-width: 559\.98px\)/);
});

test('the stacked-icon rule for the landscape category row does not reach the side column', () => {
  assert.match(store, /@media \(orientation: landscape\) and \(max-height: 500px\) \{\s*@container \(max-width: 559\.98px\) \{\s*\.demo-filters button > \.collectible-icon \{ display: block; margin: 0 auto 1px; \}/);
});

test('the wheel-rim shelf sits beside the landscape category column, not under it', () => {
  assert.match(store, /@media \(max-height: 500px\) and \(orientation: landscape\) \{\s*@container \(min-width: 560px\) \{\s*\.demo-showroom\[data-rim-store\] \{ grid-template-columns: minmax\(118px, 22%\) minmax\(0, 1fr\); grid-template-areas: 'filters checkout'; \}/);
});

test('portrait phones follow the concept: category column on the left, offers as rows beside it', () => {
  const portrait = store.slice(store.indexOf('/* Concept board (portrait phone)'));
  assert.ok(portrait.length > 40, 'portrait concept block exists');
  assert.match(portrait, /@media \(max-width: 600px\) and \(orientation: portrait\) \{\s*@container \(min-width: 260px\) \{/);
  assert.match(portrait, /\.demo-showroom \{ grid-template-columns: minmax\(88px, 30%\) minmax\(0, 1fr\); grid-template-areas: 'checkout checkout' 'filters catalog';/);
  assert.match(portrait, /\.demo-showroom\[data-rim-store\] \{[^}]*grid-template-areas: 'filters checkout';/);
  assert.match(portrait, /\.demo-filters:has\(> \[data-rim-open-store\]\) \{ grid-template-columns: minmax\(0, 1fr\);/, 'beats the two-row rim grid');
  assert.match(portrait, /\.demo-filters:has\(> \[data-rim-open-store\]\) > button \{[^}]*min-height: 44px;/);
  assert.match(portrait, /\.demo-catalog \{ grid-template-columns: minmax\(0, 1fr\);/);
  assert.match(portrait, /\.demo-item-preview \{[^}]*grid-template-areas: 'art name' 'art state' 'art price';/);
  assert.match(portrait, /:deep\(\.garage-vfx-art\) \{ grid-area: art; width: 64px; height: 64px;/);
});

test('Trial Collection follows the concept: one chip row of filters and items as rows with art on the left', () => {
  const vue = readFileSync(new URL('../src/Wave3DemoCollection.vue', import.meta.url), 'utf8');
  const style = vue.slice(vue.indexOf('<style scoped>'));
  const rule = selector => style.match(new RegExp(`\\n${selector.replace(/[[\]().*"]/g, '\\$&')} \\{([^}]*)\\}`))?.[1] ?? '';
  assert.match(rule('.collection-filters'), /display: grid;[^]*grid-template-columns: repeat\(auto-fit, minmax\(min\(100%, 96px\), 1fr\)\);/);
  assert.match(rule('.collection-grid'), /grid-template-columns: repeat\(auto-fill, minmax\(min\(100%, 300px\), 1fr\)\);/);
  const row = rule('.collection-item');
  assert.match(row, /display: grid;/);
  assert.match(row, /grid-template-columns: 72px auto minmax\(0, 1fr\);/);
  assert.match(row, /grid-template-areas: 'art name name' 'art state equipped';/);
  assert.match(row, /text-align: start;/);
  assert.match(style, /\.collection-item :deep\(\.garage-vfx-art\) \{ grid-area: art; width: 72px; height: 72px;/);
  assert.match(style, /\.collection-item :deep\(\.garage-skin-card-name\) \{ grid-area: name;/);
  assert.match(style, /\.collection-item > \.collection-state \{ grid-area: state;/);
  assert.match(style, /\.collection-item > \.collection-equipped \{ grid-area: equipped;/);
  assert.doesNotMatch(style, /\.collection-grid \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \}/, 'no two-card grid on narrow phones');
});

test('Effects category tiles carry the shared category icon and light up the category in focus', () => {
  const vue = readFileSync(new URL('../src/GarageSkinCatalog.vue', import.meta.url), 'utf8');
  const nav = vue.slice(vue.indexOf('<nav class="garage-vfx-index"'), vue.indexOf('</nav>'));
  assert.match(nav, /:aria-current="garageEffectFocus === category \? 'true' : undefined"/);
  assert.match(nav, /<GarageSemanticIcon :icon="GARAGE_ICONS\[`shop:\$\{category\}`\]" \/>/, 'same icon as the Trial Shop category');
  assert.match(vue, /<h4 [^>]*tabindex="-1"><GarageSemanticIcon :icon="GARAGE_ICONS\[`shop:\$\{category\}`\]" \/>/);
  const jump = vue.slice(vue.indexOf('function jumpToCategory'), vue.indexOf('const isPreviewActive'));
  assert.match(jump, /garageEffectFocus\.value = category;/, 'a jump aims the studio at that effect like a card preview does');
  const style = vue.slice(vue.indexOf('<style scoped>'));
  assert.match(style, /\.garage-vfx-index \{[^}]*display: grid;[^}]*grid-template-columns: repeat\(auto-fit, minmax\(min\(100%, 92px\), 1fr\)\);/);
  assert.match(style, /\.garage-vfx-index > span \{ grid-column: 1 \/ -1; \}/);
  assert.match(style, /\.garage-vfx-index button\[aria-current="true"\] \{[^}]*border-color: var\(--garage-select-edge\);[^}]*background: var\(--garage-select-face\);/);
});

test('the portrait phone dock uses the same angled tab plates as the desktop showroom tabs', () => {
  const dock = readFileSync(new URL('../src/garage-portrait-navigation.css', import.meta.url), 'utf8');
  const block = dock.slice(dock.indexOf('/* Concept dock'));
  assert.ok(block.length > 40, 'concept dock block exists');
  const tab = '#garage-screen #garage-portrait-nav .garage-section-nav button';
  const rule = selector => block.match(new RegExp(`${selector.replace(/[[\]().*"#:]/g, '\\$&')} \\{([^}]*)\\}`))?.[1] ?? '';
  assert.match(rule(tab), /position: relative;[^}]*isolation: isolate;[^}]*border-color: transparent;[^}]*background: none;[^}]*box-shadow: none;/);
  assert.match(rule(`${tab}::before`), /clip-path: polygon\(8px 0, 100% 0, calc\(100% - 8px\) 100%, 0 100%\);/);
  assert.match(rule(`${tab}[aria-pressed="true"]::before`), /background: var\(--garage-select-face\);[^}]*var\(--garage-select-rail\), var\(--garage-select-glow\)/);
  const selected = dock.match(/#garage-screen #garage-portrait-nav \.garage-section-nav button\[aria-pressed="true"\] \{([^}]*)\}/)?.[1] ?? '';
  assert.match(selected, /color: var\(--garage-select-ink\);/);
  assert.doesNotMatch(selected, /background|border-color|box-shadow/, 'selected face is painted by the plate, not a rectangle');
  assert.match(rule(`${tab}:focus-visible`), /outline: 2px solid #d6f8ff;/);
  assert.match(block, /@media \(hover: hover\) and \(pointer: fine\) \{\s*#garage-screen #garage-portrait-nav \.garage-section-nav button:not\(\[aria-pressed="true"\]\):hover::before \{[^}]*background: var\(--garage-hover-fill\);/);
});

test('a selected or previewed car card uses the cyan selection, never the warm race or action colours', async () => {
  const { readdirSync } = await import('node:fs');
  const dir = new URL('../src/', import.meta.url);
  const offenders = [];
  let cyan = 0;
  for (const file of readdirSync(dir).filter(name => /\.(css|vue)$/.test(name))) {
    const text = readFileSync(new URL(file, dir), 'utf8');
    for (const [, selector, body] of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!/garage-car-options[^{]*(?<!:not\(|:has\(> )button\[(aria-pressed|data-car-preview)="true"\]/.test(selector)) continue;
      if (/var\(--garage-select-edge\)/.test(body)) cyan += 1;
      for (const paint of body.match(/(?:background|border-color|box-shadow)\s*:[^;]+/g) ?? [])
        if (/#f[0-9a-f]{5}|#e[0-9a-f]a|warm|amber|--motorsport-action|#8eaff2/i.test(paint)) offenders.push(`${file}: ${paint.replace(/\s+/g, ' ').trim()}`);
    }
  }
  assert.deepEqual(offenders, []);
  assert.ok(cyan >= 4, `found ${cyan} cyan car selection rules`);
});

test('Missions follow the concept: one mission per row, the claim or claimed mark at the row end, no legacy purple', () => {
  const vue = readFileSync(new URL('../src/GarageMissionBoard.vue', import.meta.url), 'utf8');
  const style = vue.slice(vue.indexOf('<style'));
  assert.match(style, /\.garage-mission-grid \{ display:grid; grid-template-columns:minmax\(0,1fr\); gap:10px; container-type:inline-size; \}/);
  const wide = style.slice(style.indexOf('@container (min-width: 440px)'));
  assert.ok(wide.length > 40, 'wide row rule exists');
  assert.match(wide, /\.garage-mission-meta \{ display:grid; grid-template-columns:minmax\(0,1fr\) auto;/);
  assert.match(wide, /\.garage-mission-meta > :is\(\.garage-mission-claim, \.wave3-demo-art\) \{ grid-column:2; grid-row:1 \/ span 6; align-self:center; \}/);
  assert.doesNotMatch(style, /#373057|#f0d1ff/, 'tags use the brand surfaces');
  assert.match(style, /\.garage-mission-coming \{[^}]*background:var\(--garage-surface-card\);[^}]*border:1px solid var\(--garage-surface-edge\);/);
});

test('portrait phones show paints as the concept four-across swatch grid with the name under each swatch', () => {
  const panel = readFileSync(new URL('../src/GaragePanel.vue', import.meta.url), 'utf8');
  assert.match(panel, /<style src="\.\/garage-paint-swatches\.css"><\/style>/);
  assert.ok(panel.indexOf('garage-paint-swatches.css') > panel.indexOf('garage-portrait-navigation.css'), 'loads after the card grid rules');
  // The state word stays in the button's accessible name; the swatch grid shows the state icon only.
  assert.match(panel, /<span class="garage-paint-badge-label">\{\{ copy\[paintState\(id\)\] \}\}<\/span><\/span>/);
  const css = readFileSync(new URL('../src/garage-paint-swatches.css', import.meta.url), 'utf8');
  const block = marker => css.slice(css.indexOf(marker), css.indexOf('\n}\n', css.indexOf(marker)));
  const phone = block('@media (max-width: 650px) and (orientation: portrait) {');
  const tile = '#garage-screen .garage-paints .paint-options > button[data-paint]';
  const rule = sel => phone.slice(phone.indexOf(sel + ' {'), phone.indexOf('}', phone.indexOf(sel + ' {')));
  assert.match(rule('#garage-screen .garage-paints .paint-options'), /grid-template-columns: repeat\(4, minmax\(0, 1fr\)\);/);
  assert.match(rule(tile), /min-height: 44px;/);
  assert.match(rule(`${tile} .garage-paint-meta`), /flex-direction: column;[^}]*align-items: center;/);
  assert.match(rule(`${tile} .garage-paint-name`), /text-align: center;/);
  assert.match(rule(`${tile} .garage-paint-badge-label`), /position: absolute;[^}]*clip-path: inset\(50%\);/);
  assert.match(block('@media (max-width: 359.98px) and (orientation: portrait) {'), /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);/);
  // Selection, state colours and hover stay with the shared paint rules.
  assert.doesNotMatch(css, /aria-pressed|:hover|background:(?!\s*none)|box-shadow|border-color/);
});

test('portrait phones list cars as the concept plates: one car per row, slashed name on the left, art on the right', () => {
  const panel = readFileSync(new URL('../src/GaragePanel.vue', import.meta.url), 'utf8');
  assert.match(panel, /<style src="\.\/garage-car-rows\.css"><\/style>/);
  assert.ok(panel.indexOf('garage-car-rows.css') > panel.indexOf('garage-section-layout.css'), 'loads after the compact card rules');
  const css = readFileSync(new URL('../src/garage-car-rows.css', import.meta.url), 'utf8');
  const phone = css.slice(css.indexOf('@media (max-width: 650px) and (orientation: portrait) {'));
  assert.ok(phone.length > 40, 'portrait phone block exists');
  const plate = 'body:not([data-fold-axis]) #garage-screen .garage-cars .garage-car-options > button[data-car]';
  const rule = sel => phone.slice(phone.indexOf(sel + ' {'), phone.indexOf('}', phone.indexOf(sel + ' {')));
  assert.match(rule('body:not([data-fold-axis]) #garage-screen .garage-cars .garage-car-options'), /grid-template-columns: minmax\(0, 1fr\);/);
  assert.match(rule(plate), /grid-template-areas: 'name art' 'badge art';[^}]*min-height: 44px;[^}]*text-align: start;/);
  assert.match(rule(`${plate} .garage-car-art`), /grid-area: art;[^}]*justify-self: end;/);
  assert.match(rule(`${plate} .garage-car-name`), /grid-area: name;/);
  assert.match(rule(`${plate} .garage-car-name::before`), /content: "\/";[^}]*color: var\(--garage-surface-corner\);/);
  assert.match(rule(`${plate} .garage-car-badge`), /grid-area: badge;/);
  // Selection, equipped and hover stay with the shared car rules: only the layout changes here.
  assert.doesNotMatch(css, /aria-pressed|data-car-preview|:hover|background:(?!\s*none)|box-shadow|border-color/);
});

test('desktop side rail lists paints as the concept one-column rows: swatch on the left, name beside it', () => {
  const css = readFileSync(new URL('../src/garage-paint-swatches.css', import.meta.url), 'utf8');
  const marker = '@media (min-width: 980px) and (orientation: landscape) {';
  const wide = css.slice(css.indexOf(marker), css.indexOf('\n}\n', css.indexOf(marker)));
  assert.ok(wide.length > 40, 'desktop block exists');
  const row = '#garage-screen .garage-paints .paint-options > button[data-paint]';
  const rule = sel => wide.slice(wide.indexOf(sel + ' {'), wide.indexOf('}', wide.indexOf(sel + ' {')));
  assert.match(rule('#garage-screen .garage-paints .paint-options'), /grid-template-columns: minmax\(0, 1fr\);/);
  assert.match(rule(row), /display: grid;[^}]*grid-template-columns: minmax\(96px, 42%\) minmax\(0, 1fr\);[^}]*min-height: 64px;[^}]*text-align: start;/);
  assert.match(rule(`${row} .garage-paint-preview`), /grid-column: 1;[^}]*min-height: 0;/);
  assert.match(rule(`${row} .garage-paint-meta`), /grid-column: 2;[^}]*flex-direction: column;[^}]*align-items: flex-start;/);
  // The previewing tag sits on the swatch so it never covers a long paint name.
  assert.match(rule(`${row} .garage-preview-badge`), /left: 6px;[^}]*right: auto;/);
});

test('desktop Cars board: the shown car name plate sits on the right of the stage behind a cyan slash, and dock cars are angled plates', () => {
  const css = readFileSync(new URL('../src/garage-car-rows.css', import.meta.url), 'utf8');
  const marker = '@media (min-width: 1200px) and (min-height: 760px) and (orientation: landscape) and (pointer: fine) and (forced-colors: none) {';
  const desk = css.slice(css.indexOf(marker), css.indexOf('\n}\n', css.indexOf(marker)));
  assert.ok(desk.length > 40, 'desktop block exists');
  const brief = 'body:not([data-fold-axis]) #garage-screen[data-showroom="true"] .garage-visual > .garage-showroom-brief';
  const rule = sel => desk.slice(desk.indexOf(sel + ' {'), desk.indexOf('}', desk.indexOf(sel + ' {')));
  assert.match(rule(brief), /inset: clamp\(32px, 6vh, 72px\) clamp\(20px, 3vw, 48px\) auto auto;/);
  assert.match(rule(`${brief} > h3::before`), /content: "\/";[^}]*color: #6de6f4;/);
  assert.match(rule('body:not([data-fold-axis]) #garage-screen .garage-cars .garage-car-options > button[data-car]'), /border-radius: 4px 16px 4px 16px;/);
});

const TABLET_PORTRAIT = '@media (min-width: 651px) and (max-width: 979px) and (orientation: portrait) {';
const block = (file, marker) => {
  const css = readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
  return css.slice(css.indexOf(marker), css.indexOf('\n}\n', css.indexOf(marker)));
};
const ruleIn = (css, sel) => css.slice(css.indexOf(sel + ' {'), css.indexOf('}', css.indexOf(sel + ' {')));

test('portrait tablets list paints as the concept two-column rows: swatch on the left, name beside it', () => {
  const tab = block('garage-paint-swatches.css', TABLET_PORTRAIT);
  assert.ok(tab.length > 40, 'tablet portrait block exists');
  const row = 'body:not([data-fold-axis]) #garage-screen .garage-paints .paint-options > button[data-paint]';
  assert.match(ruleIn(tab, 'body:not([data-fold-axis]) #garage-screen .garage-paints .paint-options'), /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
  assert.match(ruleIn(tab, row), /display: grid;[^}]*grid-template-columns: minmax\(72px, 40%\) minmax\(0, 1fr\);[^}]*min-height: 56px;[^}]*text-align: start;/);
  assert.match(ruleIn(tab, `${row} .garage-paint-preview`), /grid-column: 1;[^}]*min-height: 0;/);
  assert.match(ruleIn(tab, `${row} .garage-paint-meta`), /grid-column: 2;[^}]*flex-direction: column;[^}]*align-items: flex-start;/);
  assert.match(ruleIn(tab, `${row} .garage-preview-badge`), /left: 4px;[^}]*right: auto;/);
  assert.doesNotMatch(tab, /aria-pressed|:hover|background:(?!\s*none)|box-shadow|border-color/, 'selection and hover paint stay with the shared tokens');
});

test('portrait tablets show cars as the concept two-column cards: slashed name on top, art below, status under it', () => {
  const tab = block('garage-car-rows.css', TABLET_PORTRAIT);
  assert.ok(tab.length > 40, 'tablet portrait block exists');
  const card = 'body:not([data-fold-axis]) #garage-screen .garage-cars .garage-car-options > button[data-car]';
  assert.match(ruleIn(tab, 'body:not([data-fold-axis]) #garage-screen .garage-cars .garage-car-options'), /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
  assert.match(ruleIn(tab, card), /grid-template-areas: 'name' 'art' 'badge';[^}]*justify-items: start;[^}]*text-align: start;/);
  assert.match(ruleIn(tab, `${card} .garage-car-art`), /grid-area: art;[^}]*justify-self: center;/);
  assert.match(ruleIn(tab, `${card} .garage-car-name::before`), /content: "\/";[^}]*color: var\(--garage-surface-corner\);/);
  assert.doesNotMatch(tab, /aria-pressed|:hover|background:(?!\s*none)|box-shadow|border-color/, 'selection and hover paint stay with the shared tokens');
});
