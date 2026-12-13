import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const stylesheet = name => readFileSync(new URL('../src/' + name, import.meta.url), 'utf8');
const markup = '<section class="intro"><button class="lobby-picker-toggle" id="mode">Classic</button><div class="lobby-race-heading" id="hero">Coast</div><div class="race-mode-tabs"><button id="selected" aria-pressed="true">Custom</button></div></section><section id="track-chooser" class="track-chooser"><header class="track-chooser-heading" id="heading">Track selection</header><div class="track-select"><button class="track-card-select" id="card"><span class="track-preview" id="preview"></span>Coast</button></div><footer class="track-chooser-footer" id="footer">Confirm</footer></section><section id="garage-screen"><div class="garage-collection" id="collection"><div class="garage-section-nav"><button id="nav">Cars</button><button id="nav-on" aria-pressed="true">Paints</button></div><div class="paint-options"><button id="paint">Metallic paint</button></div></div></section><section class="race-overlay"><div class="result-stats" id="stats"><div><span>TIME</span><strong>01:24</strong></div><div><span>POS</span><strong>01</strong></div></div></section>';
// Match the Garage component's token dependency when mounting its styles in isolation.
const baseStyles = ['style.css', 'race-lobby.css', 'track-chooser.css', 'garage-section-layout.css', 'garage-design-tokens.css'];
const ids = ['mode', 'hero', 'selected', 'heading', 'footer', 'collection', 'nav', 'nav-on', 'paint', 'stats', 'card'];
const capture = page => page.evaluate(ids => Object.fromEntries(ids.map(id => {
  const node = document.getElementById(id), css = getComputedStyle(node);
  return [id, { background: css.backgroundImage, shadow: css.boxShadow, radius: css.borderRadius,
    width: node.offsetWidth, height: node.offsetHeight }];
})), ids);

for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1024, 768], [1440, 900]]) {
  test(`shared motorsport finish preserves geometry and selection at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'none' });
    await page.setContent('<body data-phase="finished">' + markup + '</body>');
    for (const path of baseStyles)
      await page.addStyleTag({ content: stylesheet(path) });
    // The fixture isolates component paint from actual app navigation; visibility is covered by live layout specs.
    const before = await capture(page);
    await page.addStyleTag({ content: stylesheet('motorsport-surfaces.css') });
    const after = await capture(page);
    expect(after.mode.background).toBe(after.nav.background);
    expect(after.mode.background).not.toBe('none');
    expect(after.heading.background).toBe(after.footer.background);
    expect(after.heading.background).toBe(after.collection.background);
    expect(after['nav-on'].background).not.toBe(after.nav.background);
    expect(after.selected.background).not.toBe(after['nav-on'].background);
    expect(after.paint.radius).toBe('8px');
    expect(after.stats.background).not.toBe('none');
    expect(after.nav.shadow).toBe('none');
    expect(after['nav-on'].shadow).not.toBe('none');
    for (const id of ids) expect([after[id].width, after[id].height], id).toEqual([before[id].width, before[id].height]);
  });
}

test('shared finish leaves forced-color states to native semantic rules', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  await page.setContent('<body data-phase="finished">' + markup + '</body>');
  for (const path of baseStyles)
    await page.addStyleTag({ content: stylesheet(path) });
  const before = await capture(page);
  await page.addStyleTag({ content: stylesheet('motorsport-surfaces.css') });
  expect(await capture(page)).toEqual(before);
});
