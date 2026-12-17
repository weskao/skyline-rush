import { clickLobbyOption } from './helpers/home-lobby.js';
import { openSettingsSection } from './helpers/settings-browser.js';
import { toggleSettingsSection } from './helpers/settings-browser.js';
import { openGarageSection } from './helpers/garage-browser.js';
import { selectLocale } from './helpers/locale-browser.js';
import { expect } from '@playwright/test';
import { mkdirSync, appendFileSync, rmSync, writeFileSync } from 'node:fs';
import { test } from './helpers/gameplay-browser.js';
import { waitForHome } from './helpers/test.js';
import { RACE_TRACKS } from '../src/game.js';
import { CATALOGS } from '../src/i18n.ts';
import { ciTimeout } from './helpers/ci.js';
import { strayEnglish } from './helpers/i18n-english.js';
import { resizeTo } from './helpers/viewport.js';

// Proves the real flow in both locales on desktop + phone (layout and string audit per screen, live switch) and the intro scroller edge at seven desktop sizes (one boot per locale).
// Locale detection, track names and catalog completeness live in tests/i18n.test.js; nothing was moved out of this spec.
// Both locales x desktop + phone through the real flow. Screenshots go to I18N_SHOT_DIR (default test-results/i18n-shots), never artifacts/.
const SHOT_DIR = process.env.I18N_SHOT_DIR ?? 'test-results/i18n-shots';
const LOCALES = [['en', 'en-US', 'en'], ['zh-TW', 'zh-TW', 'zh-TW']]; // [catalog, Playwright (system) locale, <html lang>]
const VIEWPORTS = [['desktop', { width: 1440, height: 900 }, false], ['phone', { width: 390, height: 844 }, true]];
const FIRST_COUNTDOWN = '#countdown[data-step="3"]';
const MIN_CJK_PX = 10;
const CJK = /[㐀-鿿豈-﫿　-〿]/;
const KEY_PREFIXES = [...new Set(Object.keys(CATALOGS.en).map(key => key.split('.')[0]))];
// A catalog key shown to the player: a whole-string dotted identifier, or a real catalog prefix glued to a dotted tail.
const RAW_KEY = new RegExp(`^[a-z][A-Za-z0-9]*(\\.[A-Za-z0-9-]+)+$|(^|[^\\w.])(${KEY_PREFIXES.join('|')})\\.[A-Za-z][\\w.]*`);
const isRawKey = text => (RAW_KEY.test(text) && !/^v\d/.test(text)) || text in CATALOGS.en;

// Every user-visible string: own text nodes, aria-label, title, <option> text (even when the native select is hidden).
const collectStrings = (page, all) => page.evaluate(all => {
  const where = el => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${el.classList[0] ? `.${el.classList[0]}` : ''}`;
  const out = [{ text: document.title, where: 'document.title', override: null, key: false }];
  const description = document.querySelector('meta[name="description"]')?.content;
  if (description) out.push({ text: description, where: 'meta[description]', override: null, key: false });
  for (const el of document.body.querySelectorAll('*')) {
    if (['SCRIPT', 'STYLE', 'CANVAS'].includes(el.tagName)) continue;
    const isOption = el.tagName === 'OPTION';
    if (!all && !isOption && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const override = el.closest('[lang]:not(html)')?.getAttribute('lang') ?? null;
    const key = !!el.closest('kbd, .keymap-binding b, .keys');
    const px = parseFloat(getComputedStyle(el).fontSize);
    const push = (text, attr) => { if (text?.trim()) out.push({ text: text.trim(), where: `${where(el)}${attr ? `[${attr}]` : ''}`, override, key, px: attr ? null : px }); };
    for (const node of el.childNodes) if (node.nodeType === 3) push(node.textContent);
    push(el.getAttribute('aria-label'), 'aria-label');
    push(el.getAttribute('title'), 'title');
  }
  return out;
}, all);

// Text escaping its own control, an overflow:hidden ancestor, or the screen; overlapping HUD leaves.
const layoutProblems = (page, { blocks, leaves }) => page.evaluate(({ blocks, leaves }) => {
  const where = el => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${el.classList[0] ? `.${el.classList[0]}` : ''}`;
  const visible = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const sized = el => { const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
  const problems = { overflow: [], clipped: [], overlap: [], offscreen: [] };
  // The Pause backplate is drawn wider than the content by design. Take its
  // paint-only extent out of scrollWidth without hiding any labels or actions.
  // The actual decorated screen has already been captured for visual review.
  const pausePlate = document.createElement('style');
  pausePlate.textContent = 'body[data-phase="paused"]:not([data-tutorial], [data-fold-axis]) #race-overlay .overlay-content::before { display: none !important; }';
  document.head.append(pausePlate);
  // Readiness rings intentionally grow past their buttons. Measure scroll widths without the decorative layer.
  const effects = document.querySelectorAll('#touch-controls [data-flame="on"] > .sprint-ready-effect:not([hidden])');
  for (const effect of effects) effect.hidden = true;
  const doc = document.documentElement;
  if (doc.scrollWidth > doc.clientWidth) problems.overflow.push(`page ${doc.scrollWidth}>${doc.clientWidth}`);
  if (document.body.scrollWidth > doc.clientWidth) problems.overflow.push(`body ${document.body.scrollWidth}>${doc.clientWidth}`);
  for (const selector of blocks) for (const el of document.querySelectorAll(selector)) {
    // A deliberate horizontal scroller (the track carousel) is not an overflow defect.
    if (visible(el) && el.scrollWidth > el.clientWidth && !['auto', 'scroll'].includes(getComputedStyle(el).overflowX)) problems.overflow.push(`${selector} ${el.scrollWidth}>${el.clientWidth}`);
  }
  for (const effect of effects) effect.hidden = false;
  pausePlate.remove();
  const range = document.createRange();
  for (const el of document.body.querySelectorAll('*')) {
    if (['SCRIPT', 'STYLE', 'CANVAS', 'OPTION', 'SELECT', 'svg'].includes(el.tagName) || !visible(el) || !sized(el)) continue;
    const text = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).map(n => n.textContent.trim()).join(' ');
    if (!text) continue;
    const ancestors = []; for (let a = el; a && a !== document.body; a = a.parentElement) ancestors.push(a);
    // Visually-hidden helpers (1px clip boxes). A zero-height <main> that only holds positioned children must not hide its subtree.
    if (ancestors.some(a => !sized(a) && getComputedStyle(a).overflow !== 'visible')) continue;
    const rects = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).flatMap(n => { range.selectNodeContents(n); return [...range.getClientRects()].filter(r => r.width > 0 && r.height > 0); });
    const tag = `${where(el)} "${text.slice(0, 40)}"`;
    const cs = getComputedStyle(el);
    if (el.clientWidth > 0 && cs.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1 && !['auto', 'scroll'].includes(cs.overflowX)) problems.clipped.push(`${tag} scrollWidth ${el.scrollWidth}>${el.clientWidth}`);
    const scrollsX = ancestors.some(a => ['auto', 'scroll'].includes(getComputedStyle(a).overflowX)); // reachable by scrolling, e.g. the track carousel
    for (const r of scrollsX ? [] : rects) {
      if (r.left < -1 || r.right > innerWidth + 1) { problems.offscreen.push(`${tag} x ${Math.round(r.left)}..${Math.round(r.right)} of ${innerWidth}`); break; }
    }
    // An interactive control's label must stay inside its own box.
    if (el.matches('button, a, summary, kbd, label')) {
      const box = el.getBoundingClientRect();
      if (rects.some(r => r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1)) problems.clipped.push(`${tag} text escapes its control box`);
    }
    // Content inside a scroller (auto/scroll) is reachable by scrolling, so clipping ancestors beyond it do not count on that axis.
    let scrollX = false, scrollY = false;
    for (const a of ancestors) {
      const s = getComputedStyle(a);
      const clipX = !scrollX && ['hidden', 'clip'].includes(s.overflowX), clipY = !scrollY && ['hidden', 'clip'].includes(s.overflowY);
      if (a !== el) { scrollX ||= ['auto', 'scroll'].includes(s.overflowX); scrollY ||= ['auto', 'scroll'].includes(s.overflowY); }
      if (!clipX && !clipY) continue;
      const box = a.getBoundingClientRect();
      if (rects.some(r => (clipX && (r.left < box.left - 1.5 || r.right > box.right + 1.5)) || (clipY && (r.top < box.top - 1.5 || r.bottom > box.bottom + 1.5)))) { problems.clipped.push(`${tag} cut by ${where(a)}`); break; }
    }
  }
  // Same method as responsive-browser.spec.js: boxes of HUD blocks must stay apart. Nested pairs are skipped (a leaf lives inside its block).
  const arrow = document.querySelector('#position-change');
  const [hidden, text] = [arrow.hidden, arrow.textContent];
  Object.assign(arrow, { hidden: false, textContent: '↓' });
  const els = [...new Set(leaves)].flatMap(selector => { const el = document.querySelector(selector); return el && visible(el) ? [[selector, el]] : []; });
  for (const [i, [name, a]] of els.entries()) for (const [other, b] of els.slice(i + 1)) {
    if (a.contains(b) || b.contains(a)) continue;
    // Live-region containers have a box even while empty; only a message that is showing text can collide.
    if ([a, b].some(el => el.matches('.driving-message, .event-callout') && !el.textContent.trim())) continue;
    const [x, y] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
    const apart = x.right <= y.left + 0.5 || y.right <= x.left + 0.5 || x.bottom <= y.top + 0.5 || y.bottom <= x.top + 0.5;
    if (!apart) problems.overlap.push(`${name} x ${other}`);
  }
  Object.assign(arrow, { hidden, textContent: text });
  return problems;
}, { blocks, leaves });

const PANELS = ['#intro', '.overlay-content', '#race-overlay', '#controls-panel', '#settings-panel', '.vfx-settings', '#history-screen', '#garage-screen', '#leave-screen',
  '.topbar', '.telemetry', '.race-info', '.aero-tools', '#touch-controls', '.track-select', '.intro-actions', '.intro-controls', '.leaderboard', '.result-stats'];
// HUD blocks (same list as responsive-browser.spec.js) plus the airflow, gauge and flight-label elements this task is about.
const HUD = ['.position-stat', '.leaderboard', '.race-route-map', '.race-progress', '.mode-indicator', '.speedometer', '.flight-telemetry', '.aero-tools', '#controls-button', '#pause-button',
  '.airflow-hud', '.flight-director', '.altitude-ladder', ...['fly', 'boost', 'nitro', 'throttle'].map(action => `[data-control="${action}"]`)];
const HUD_LEAVES = [...HUD, '#flight-mode', '#flight-budget', '#flight-state', '#flight-instruction', '#speed-caption', '.speed-number', '.altitude-stat', '.fuel-stat', '#style-score', '#position-change',
  '.event-callout', '.driving-message', '#airflow-toggle', '#aero-start', '#vfx-panel > summary'];

async function settle(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect?.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))));
  await page.waitForTimeout(150);
}

function makeContext(page, id, locale, htmlLang) {
  const dir = `${SHOT_DIR}/${id}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  return { page, id, dir, locale, htmlLang, errors, n: 0, seen: new Set() };
}

// One screen: screenshot, locale content checks, layout checks. Soft expects, so a whole flow reports every defect at once.
async function check(cx, step, { hud = false, all = false, live = false } = {}) {
  const { page, locale } = cx;
  if (!live) await settle(page); // live: a callout is gone once its animation ends, so capture it straight away
  const shot = `${cx.dir}/${String(++cx.n).padStart(2, '0')}-${step}.png`;
  await page.screenshot({ path: shot });
  if (step === 'countdown') {
    expect(await page.locator(FIRST_COUNTDOWN).isVisible(), `${cx.id} countdown capture shows the first numeral`).toBe(true);
  }
  const strings = await collectStrings(page, all);
  const bad = { rawKeys: [], cjkInEn: [], strayEnglish: [], tinyCjk: [] };
  const hiddenStray = []; // whole-DOM scan: markup placeholders that main.js rewrites before they are shown; logged, not asserted
  for (const { text, where, override, key, px } of strings) {
    if (isRawKey(text)) bad.rawKeys.push(`${where}: ${text}`);
    if (locale === 'en' && override !== 'zh-TW' && CJK.test(text)) bad.cjkInEn.push(`${where}: ${text}`);
    // Han strokes need more pixels than Latin: below MIN_CJK_PX the glyphs blur together.
    if (locale === 'zh-TW' && px && px < MIN_CJK_PX && CJK.test(text)) bad.tinyCjk.push(`${where}: "${text.slice(0, 30)}" ${px}px`);
    if (locale === 'zh-TW' && override !== 'en' && !key) {
      const stray = strayEnglish(text);
      if (stray.length) (all ? hiddenStray : bad.strayEnglish).push(`${where}: "${text}" -> ${stray.join(' ')}`);
    }
  }
  const layout = await layoutProblems(page, { blocks: PANELS, leaves: hud ? HUD_LEAVES : [] });
  if (hiddenStray.length) appendFileSync(`${cx.dir}/findings.txt`, `## ${step} [hidden-dom English placeholders, info only] ${shot}\n${hiddenStray.map(line => `  - ${line}`).join('\n')}\n`);
  const lang = await page.evaluate(() => document.documentElement.lang);
  const findings = { ...bad, ...layout, ...(lang === cx.htmlLang ? {} : { htmlLang: [`${lang} != ${cx.htmlLang}`] }) };
  for (const [category, lines] of Object.entries(findings)) {
    // A persistent defect is reported at the first screen that shows it, not on every later one.
    const list = lines.filter(line => !cx.seen.has(`${category}|${line}`));
    list.forEach(line => cx.seen.add(`${category}|${line}`));
    if (!list.length) continue;
    appendFileSync(`${cx.dir}/findings.txt`, `## ${step} [${category}] ${shot}\n${list.map(line => `  - ${line}`).join('\n')}\n`);
    expect.soft(list, `${cx.id} / ${step} / ${category} / ${shot}`).toEqual([]);
  }
}
// The callout must show text in the active language (it resolves through t() when queued).
const calloutText = async (cx, step) => {
  const text = (await cx.page.locator('#event-callout').innerText()).trim();
  expect.soft(text.length, `${cx.id} ${step} callout has text`).toBeGreaterThan(0);
  expect.soft(CJK.test(text), `${cx.id} ${step} callout "${text}" language`).toBe(cx.locale === 'zh-TW');
  appendFileSync(`${cx.dir}/callouts.txt`, `${step}: ${text.replace(/\n/g, ' | ')}\n`);
};
const noErrors = cx => expect.soft(cx.errors, `${cx.id} page errors`).toEqual([]);
const reloadHome = async page => {
  await page.reload();
  await waitForHome(page);
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
};

const holdFirstCountdown = async page => {
  // Keep the first numeral available for the screenshot and layout audit on slow WebGL frames.
  await page.route(url => url.pathname === '/src/frame-pacing.ts', async route => {
    const response = await route.fetch();
    const source = await response.text();
    const tick = 'race.countdown = Math.max(0, race.countdown - elapsed);';
    if (source.split(tick).length !== 2) throw new Error('Expected one countdown clock');
    await route.fulfill({ response, body: source.replace(tick, 'if (!window.__holdLocaleCountdown) ' + tick) });
  });
};

for (const [locale, system, htmlLang] of LOCALES) {
  test.describe(`narrow portrait countdown ${locale}`, () => {
    test.use({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true, locale: system });

    test('keeps the full localized cockpit status inside the viewport', async ({ gameplayPage: page }) => {
      const cx = makeContext(page, `${locale}-360x800`, locale, htmlLang);
      await holdFirstCountdown(page);
      await reloadHome(page);
      await page.evaluate(() => { window.__holdLocaleCountdown = true; });
      await page.locator('#start-button').click();
      await expect(page.locator(FIRST_COUNTDOWN)).toBeVisible({ timeout: ciTimeout(30000) });
      await expect(page.locator('#intro')).toBeHidden();
      await expect(page.locator('#nitro-status')).toBeVisible();
      await check(cx, 'countdown');
    });
  });
}

test.describe('phone touch layout audit', () => {
  test.use({ viewport: VIEWPORTS[1][1], hasTouch: true, isMobile: true });

  test('distinguishes the NITRO readiness ring from overflowing controls', async ({ gameplayPage: page }) => {
    await page.locator('#start-button').click();
    const nitro = page.locator('#touch-controls .touch-nitro');
    await expect(nitro).toHaveAttribute('data-flame', 'on');
    await nitro.evaluate(button => {
      const effect = button.querySelector('.sprint-ready-effect');
      const ring = effect.animate([{ transform: 'scale(1.5)' }], { duration: 560, fill: 'both', pseudoElement: '::after' });
      ring.pause();
      ring.currentTime = 559;
    });
    const overflow = async () => (await layoutProblems(page, { blocks: ['#touch-controls'], leaves: [] })).overflow;
    expect(await overflow()).toEqual([]);
    await nitro.evaluate(button => { button.style.translate = '100vw 0'; });
    expect(await overflow()).toContainEqual(expect.stringMatching(/^#touch-controls /));
  });
});

for (const [vpName, viewport, hasTouch] of VIEWPORTS) for (const [locale, system, htmlLang] of LOCALES) {
  test.describe(`i18n flow ${locale} ${vpName}`, () => {
    test.use({ viewport, hasTouch, isMobile: hasTouch, locale: system, actionTimeout: ciTimeout(15000) });

    test('walk start, tracks, panels, race HUD, callouts, pause, results, history and a live switch', async ({ gameplayPage: page }) => {
      test.setTimeout(ciTimeout(420000));
      const cx = makeContext(page, `${locale}-${vpName}`, locale, htmlLang);
      const pressed = async code => expect.soft(await page.locator('#locale-select').inputValue() === code, `${cx.id} switch ${code}`).toBe(code === cx.locale);

      // Start screen, fresh profile: locked tracks show their unlock hints.
      await waitForHome(page);
      await check(cx, 'start');
      await pressed('en'); await pressed('zh-TW');

      // Audio, controls and VFX panels.
      await page.locator('#settings-button').click();
      await check(cx, 'audio-panel');
      // Volume sliders and Mute all: the visible label and each slider's accessible name come from the active catalog.
      const L = CATALOGS[cx.locale];
      expect.soft(await page.locator('#settings-label-audio').textContent(), `${cx.id} audio heading`).toBe(L['audio.head']);
      expect.soft(await page.locator('#mute-all > span').textContent(), `${cx.id} mute all`).toBe(L['audio.muteAll']);
      for (const kind of ['music', 'sfx']) {
        expect.soft(await page.locator(`[data-audio="${kind}"] > span[data-i18n]`).textContent(), `${cx.id} ${kind} label`).toBe(L[`audio.${kind}`]);
        expect.soft(await page.locator(`[data-audio="${kind}"] + input[type="range"]`).getAttribute('aria-label'), `${cx.id} ${kind} slider name`).toBe(L[`audio.${kind}Volume`]);
      }
      await page.locator('#mute-all').click();
      expect.soft(await page.locator('#mute-all > span').textContent(), `${cx.id} unmute all`).toBe(L['audio.unmuteAll']);
      expect.soft(await page.locator('[data-audio="music"] + input[type="range"]').getAttribute('aria-valuetext'), `${cx.id} muted slider value`).toBe(L['audio.muted']);
      expect.soft(await page.locator('[data-audio="music"] > b').textContent(), `${cx.id} muted badge`).toBe(L['audio.off']);
      await check(cx, 'audio-panel-muted');
      await page.locator('#mute-all').click();
      await openSettingsSection(page, 'driving');
      await check(cx, 'controls-panel');
      await page.locator('.settings-content').evaluate(el => { el.scrollTop = el.scrollHeight; });
      await check(cx, 'controls-panel-bottom');
      await toggleSettingsSection(page, 'driving');
      {
        await toggleSettingsSection(page, 'display');
        await check(cx, 'vfx-panel');
        await page.locator('.vfx-settings .custom-select button').first().click();
        await check(cx, 'vfx-select-open');
        await page.keyboard.press('Escape');
        await page.locator('.vfx-tuning summary').click();
        await check(cx, 'vfx-fine-tuning');
        await toggleSettingsSection(page, 'display');
      }

      // Unlock every track so all ten route maps render, then walk them.
      await page.evaluate(ids => localStorage.setItem('skyline-rush-unlocked', JSON.stringify(ids)), Object.keys(RACE_TRACKS));
      await holdFirstCountdown(page);
      await reloadHome(page);
      await check(cx, 'tracks-unlocked');
      for (const [id] of Object.entries(RACE_TRACKS)) {
        await clickLobbyOption(page, `[data-track="${id}"]`);
        if (['taipei', 'cosmic'].includes(id)) await check(cx, `track-${id}`);
        else {
          const strings = await collectStrings(page, false);
          const hits = strings.filter(({ text }) => isRawKey(text) || (cx.locale === 'en' && CJK.test(text) && !text.includes('繁體中文')));
          expect.soft(hits, `${cx.id} track ${id}`).toEqual([]);
        }
      }
      await clickLobbyOption(page, '[data-track="coast"]');

      // Garage.
      await page.locator('#garage-button').click();
      await check(cx, 'garage');
      await openGarageSection(page, 'paints');
      await page.locator('[data-paint]').nth(2).click();
      await check(cx, 'garage-paint');
      await page.locator('#garage-close').click();

      // History with no runs yet.
      await page.locator('.history-button').click();
      await check(cx, 'history-empty');
      await page.locator('#history-screen .custom-select button').first().click();
      await check(cx, 'history-select-open');
      await page.keyboard.press('Escape');
      await page.locator('#history-close').click();

      // Race: countdown, HUD, airflow, flight, callouts.
      await page.evaluate(() => { window.__holdLocaleCountdown = true; });
      await page.locator('#start-button').click();
      await expect(page.locator(FIRST_COUNTDOWN)).toBeVisible({ timeout: ciTimeout(30000) });
      await expect(page.locator('#intro')).toBeHidden();
      await check(cx, 'countdown');
      await page.evaluate(() => { window.__holdLocaleCountdown = false; });
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
      await expect(page.locator('#countdown')).toBeHidden();
      await check(cx, 'race-hud', { hud: true });
      // The live route map's player marker tooltip must read like the leaderboard row (identity key stays YOU).
      expect.soft(await page.locator('#race-route-map [data-racer="YOU"] title').textContent(), `${cx.id} route-map player marker tooltip`).toBe(CATALOGS[cx.locale]['hud.you']);
      {
        await page.keyboard.press('v');
        await check(cx, 'race-hud-airflow', { hud: true });
        await page.keyboard.press('v'); // off again: the flight HUD is checked on its own (airflow + flight HUD collide on phones in en too, tracked separately), and a persisted airflow-on would hide the intro after the reload below
      }
      await page.evaluate(() => { document.activeElement?.blur(); Object.assign(window.gameplay.race.player, { speed: 90 }); }); // the clicked toggle keeps focus and would swallow Space
      await page.keyboard.down('Space');
      // The flight HUD must really be showing: a focused toggle would swallow Space and leave the road HUD on screen.
      // Wait on the takeoff itself: game time is frame-bound, so a fixed sleep can end before a slow CI frame lifts off.
      await expect.soft(page.locator('body'), `${cx.id} airborne during flight`).toHaveClass(/airborne/);
      await expect.soft(page.locator('#flight-mode'), `${cx.id} flight mode label`).toHaveText(CATALOGS[cx.locale]['hud.flightMode']);
      await page.waitForTimeout(700); // let the flight HUD settle before its screenshot
      await check(cx, 'race-hud-flight', { hud: true });
      await page.keyboard.up('Space');
      await expect(page.locator('body')).not.toHaveClass(/airborne/, { timeout: ciTimeout(35_000) }); // wait for the actual descent on software WebGL
      await expect(page.locator('.flight-director')).toHaveCSS('opacity', '0'); // and not over the flight HUD's 0.3s fade-out
      await page.evaluate(() => { window.gameplay.race.player.perfectLines++; });
      await expect(page.locator('#event-callout')).toBeVisible();
      await calloutText(cx, 'callout-perfect');
      await check(cx, 'callout-perfect', { hud: true, live: true });
      await page.waitForTimeout(1400);
      await page.evaluate(() => { const car = window.gameplay.race.player; car.nearMisses++; car.nearMiss = { time: window.gameplay.race.elapsed, combo: 3, charge: 0.2 }; });
      await expect(page.locator('#event-callout')).toBeVisible();
      await calloutText(cx, 'callout-near');
      await check(cx, 'callout-near', { hud: true, live: true });
      // Outlast the 2 s race-time near-miss cooldown (src/callouts.ts) so the next pass shows its own chip.
      const nearAt = await page.evaluate(() => window.gameplay.race.elapsed);
      await expect.poll(() => page.evaluate(() => window.gameplay.race.elapsed), { timeout: ciTimeout(10_000) }).toBeGreaterThan(nearAt + 2.1);
      await page.evaluate(() => { const car = window.gameplay.race.player; car.nearMisses++; car.nearMiss = { time: window.gameplay.race.elapsed, combo: 4, charge: 37 }; });
      await expect(page.locator('#event-callout')).toBeVisible();
      await calloutText(cx, 'callout-near-charge');
      await check(cx, 'callout-near-charge', { hud: true, live: true });

      // Pause, resume, leave prompt.
      await page.locator('#pause-button').click();
      await expect(page.locator('#resume-button')).toBeVisible();
      await check(cx, 'paused');
      await page.locator('#resume-button').click();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
      await page.locator('.brand').click();
      await expect(page.locator('#leave-screen')).toBeVisible();
      await check(cx, 'leave-prompt');
      await page.locator('#leave-keep').click();

      // Results.
      await page.evaluate(() => {
        const race = window.gameplay.race;
        race.elapsed = 80;
        Object.assign(race.player, { distance: race.length - 10, speed: 60 });
      });
      await expect(page.locator('#race-overlay')).toBeVisible();
      await expect(page.locator('#result-stats')).toBeVisible(); // the overlay content arrives after the finish wipe
      await expect(page.locator('#again-button')).toBeVisible();
      await check(cx, 'results');
      await page.locator('#again-button').scrollIntoViewIfNeeded();
      await check(cx, 'results-actions');

      // Back to the intro: history and awards with a saved run, then switch language live and re-check every screen with stale text in mind.
      await reloadHome(page);
      await page.locator('.history-button').click();
      await check(cx, 'history-with-run');
      await page.locator('#history-tab-medals').click();
      await page.locator('#achievement-list').scrollIntoViewIfNeeded();
      await check(cx, 'awards');
      await page.locator('#history-close').click();
      await check(cx, 'full-dom', { all: true });

      const other = cx.locale === 'en' ? 'zh-TW' : 'en';
      await selectLocale(page, other);
      Object.assign(cx, { locale: other, htmlLang: other });
      await check(cx, `after-switch-to-${other}`);
      await page.locator('.history-button').click();
      await check(cx, 'after-switch-history');
      await page.locator('#history-close').click();
      await page.locator('#garage-button').click();
      await check(cx, 'after-switch-garage');
      await page.locator('#garage-close').click();
      await pressed(other);
      noErrors(cx);
    });
  });
}

test.describe('language detection and persistence', () => {
  // One DOM smoke; detectLocale / resolveInitialLocale (zh variants, fallback, order, saved choice, no persistence) live in tests/i18n.test.js.
  for (const [tag, expected] of [['zh-TW', 'zh-TW']]) {
    test.describe(`system language ${tag}`, () => {
      test.use({ locale: tag });
      test(`resolves to ${expected} and never persists the detected value`, async ({ page }) => {
        await page.goto('/');
        await expect(page.locator('html')).toHaveAttribute('lang', expected);
        await expect(page.locator('#locale-select')).toHaveValue(expected);
        expect(await page.evaluate(() => localStorage.getItem('skyline-rush-locale'))).toBeNull();
        const start = await page.locator('#start-button').innerText();
        expect(CJK.test(start)).toBe(expected === 'zh-TW');
        expect(CJK.test(await page.title())).toBe(expected === 'zh-TW');
      });
    });
  }

  test.describe('saved choice beats the system language and survives reload', () => {
    for (const [system, pick, other] of [['en-US', 'zh-TW', 'en']]) {
      test.describe(`system ${system}`, () => {
        test.use({ locale: system });
        test(`click ${pick}, reload, still ${pick}`, async ({ page }) => {
          await page.goto('/');
          await expect(page.locator('html')).toHaveAttribute('lang', other);
          await selectLocale(page, pick);
          await expect(page.locator('html')).toHaveAttribute('lang', pick);
          expect(await page.evaluate(() => localStorage.getItem('skyline-rush-locale'))).toBe(pick);
          await page.reload();
          await expect(page.locator('html')).toHaveAttribute('lang', pick);
          await expect(page.locator('#locale-select')).toHaveValue(pick);
          expect(CJK.test(await page.title())).toBe(pick === 'zh-TW');
        });
      });
    }
  });
});

// A status message set at runtime (not via data-i18n) must be re-rendered by a live language switch.
for (const [locale, system] of LOCALES.slice(0, 1)) test.describe(`rebind prompt ${locale}`, () => {
  test.use({ locale: system });
  test('the key-rebind prompt re-renders in the new language and back', async ({ page }) => {
    const press = code => CATALOGS[code]['keymap.press'].replace('{action}', CATALOGS[code]['keymap.fly']);
    const other = locale === 'en' ? 'zh-TW' : 'en';
    const status = page.locator('#keymap-status');
    await page.goto('/');
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'ready');
    await toggleSettingsSection(page, 'driving');
    await page.locator('[data-rebind="fly"]').click();
    await expect(status).toHaveText(press(locale));
    // The open controls panel covers the custom picker, so drive the native select it wraps (same change handler).
    await page.locator('#locale-select').selectOption(other, { force: true });
    await expect(status).toHaveText(press(other));
    await page.locator('#locale-select').selectOption(locale, { force: true });
    await expect(status).toHaveText(press(locale));
  });
});

// Reads the real 2D sign canvases (one 512x96 road sign per section type + the 1024x128 finish banner) the world paints, without any hook in the app.
// Every sign.* catalog key is one canvas, so a new section sign (e.g. boost-tunnel) is counted without editing this file.
const SIGN_COUNT = Object.keys(CATALOGS.en).filter(key => key.startsWith('sign.')).length;
const signStats = page => page.evaluate(() => window.__signCanvases.map(canvas => {
  const { width, height } = canvas;
  const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);
  let bright = 0, edge = 0, hash = 2166136261;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] > 200 && data[i + 1] > 200 && data[i + 2] > 180) { bright++; const x = (i / 4) % width; if (x < 10 || x >= width - 10) edge++; }
    hash = Math.imul(hash ^ (data[i] + data[i + 1] * 3 + data[i + 2] * 5 + data[i + 3] * 7), 16777619);
  }
  return { width, height, bright, edge, hash };
}));

for (const [locale, system] of LOCALES.slice(0, 1)) test.describe(`road signs ${locale}`, () => {
  test.use({ locale: system });
  test('every sign canvas draws text, keeps it inside the frame, and repaints on a language switch', async ({ page }) => {
    await page.addInitScript(() => {
      window.__signCanvases = [];
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        if (type === '2d' && ((this.width === 512 && this.height === 96) || (this.width === 1024 && this.height === 128)) && !window.__signCanvases.includes(this)) window.__signCanvases.push(this);
        return original.call(this, type, ...rest);
      };
    });
    await page.goto('/');
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'ready');
    const dump = async tag => {
      mkdirSync(`${SHOT_DIR}/signs`, { recursive: true });
      const urls = await page.evaluate(() => window.__signCanvases.map(canvas => canvas.toDataURL('image/png')));
      urls.forEach((url, i) => writeFileSync(`${SHOT_DIR}/signs/${tag}-${i}.png`, Buffer.from(url.split(',')[1], 'base64')));
    };
    const before = await signStats(page);
    await dump(locale);
    expect(before.length).toBe(SIGN_COUNT);
    for (const [i, sign] of before.entries()) {
      expect.soft(sign.bright, `${locale} sign ${i} has text pixels`).toBeGreaterThan(150);
      expect.soft(sign.edge, `${locale} sign ${i} text touches the frame`).toBe(0);
    }
    const other = locale === 'en' ? 'zh-TW' : 'en';
    await selectLocale(page, other);
    const after = await signStats(page);
    await dump(`${locale}-then-${other}`);
    for (const [i, sign] of after.entries()) {
      expect.soft(sign.bright, `${other} sign ${i} has text pixels`).toBeGreaterThan(150);
      expect.soft(sign.edge, `${other} sign ${i} text touches the frame`).toBe(0);
      expect.soft(sign.hash, `sign ${i} repainted after switching to ${other}`).not.toBe(before[i].hash);
    }
  });
});

// The desktop briefing scrolls independently of the fixed Start dock. Check the clip edge at the end of the briefing,
// where every last line should be fully reachable regardless of locale or viewport height.
const introLines = scroller => scroller.evaluate(intro => {
  const box = intro.getBoundingClientRect();
  const edge = box.top + intro.clientTop + intro.clientHeight;
  const range = document.createRange();
  const lines = [];
  for (const el of intro.querySelectorAll('*')) {
    // The fixed showcase camera dock is nested in #intro but not in its scroll flow;
    // its placement is covered by showcase-camera-browser.spec.js.
    if (el.closest('.showcase-camera-dock') || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    for (const node of el.childNodes) {
      if (node.nodeType !== 3 || !node.textContent.trim()) continue;
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) if (r.width > 0 && r.height > 0) lines.push({ text: node.textContent.trim().slice(0, 24), top: r.top, bottom: r.bottom });
    }
  }
  return { edge, lines };
});
// One boot per locale: the seven desktop sizes share a layout class, so the page boots at the first size and resizeTo walks the rest.
const INTRO_SIZES = [[1440, 900], [1600, 900], [1280, 900], [1920, 1080], [1440, 800], [1366, 768], [1280, 720]];
for (const [locale, system] of LOCALES) {
  test.describe(`intro bottom edge ${locale} desktop sizes`, () => {
    test.use({ locale: system, viewport: { width: INTRO_SIZES[0][0], height: INTRO_SIZES[0][1] } });
    test('the last briefing line clears the scroller edge and Start stays visible', async ({ page }) => {
      test.setTimeout(ciTimeout(60000)); // folded 7 sizes: ~80 CI s estimated
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      const intro = page.locator('#intro');
      const scroller = intro.locator('.lobby-setup');
      const settleIntro = () => intro.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
      const cut = ({ edge, lines }) => lines.filter(line => line.top < edge - 0.5 && line.bottom > edge + 0.5).map(line => `"${line.text}" ${Math.round(line.top)}..${Math.round(line.bottom)} edge ${Math.round(edge)}`);
      for (const [i, [width, height]] of INTRO_SIZES.entries()) {
        await test.step(`${width}x${height}`, async () => {
          if (i) {
            await resizeTo(page, width, height);
            await scroller.evaluate(el => { el.scrollTop = 0; });
          }
          await settleIntro();
          const size = `${locale} ${width}x${height}`;
          const start = page.locator('#start-button');
          const before = await start.boundingBox();
          const dock = await intro.locator('.intro-actions').boundingBox();
          const briefing = await scroller.boundingBox();
          const keyHints = intro.locator('.intro-controls');
          if (await keyHints.isVisible()) {
            const overflow = await keyHints.evaluate(el => el.scrollWidth - el.clientWidth);
            expect.soft(overflow, `${size}: both drive binding sets fit inside the briefing`).toBeLessThanOrEqual(0);
          }
          expect.soft(briefing.y + briefing.height, `${size}: briefing clears the fixed dock`).toBeLessThanOrEqual(dock.y);
          await scroller.evaluate(el => { el.scrollTop = el.scrollHeight; });
          const last = await introLines(scroller);
          expect.soft(cut(last), `${size}: lines cut at the end of the briefing`).toEqual([]);
          expect.soft(await start.boundingBox(), `${size}: scrolling does not move Start`).toEqual(before);
          const lowest = last.lines.reduce((a, b) => (b.bottom > a.bottom ? b : a));
          expect.soft(lowest.bottom, `${size}: last line fully visible once scrolled`).toBeLessThanOrEqual(last.edge + 0.5);
          await expect.soft(page.locator('#start-button'), `${size}: Start is fully visible once scrolled`).toBeInViewport({ ratio: 1 });
        });
      }
    });
  });
}
