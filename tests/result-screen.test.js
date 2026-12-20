import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resultView, setupResultScreen, setupOverlayActions, animateResultCounts } from '../src/result-screen.ts';
import { timeString } from '../src/time-format.ts';
import { setLocale, t } from '../src/i18n.ts';

setLocale('en');
const race = (extra = {}) => ({ mode: 'classic', trackId: 'coast', length: 5000, elapsed: 61.5, rivals: [{}, {}, {}], hazards: [],
  result: { position: 1, time: 61.5, score: 480, stars: 2, collisions: 1, nearMisses: 3, success: true }, ...extra });
const finished = (extra = {}) => ({ best: 61.5, record: false, medals: [], series: null, cup: null, stunt: null, next: null, ...extra });

test('result screens and time formatting have their own modules', () => {
  assert.equal(typeof setupResultScreen, 'function');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  for (const moved of [/mode\.eliminationWon/, /mode\.stuntSummary/, /mode\.cupNext/, /result\.styleStars/, /const timeString =/])
    assert.doesNotMatch(main, moved);
});

test('race times read as minutes, seconds and hundredths', () => {
  assert.equal(timeString(61.5), '01:01.50');
  assert.equal(timeString(5.123), '00:05.12');
  assert.equal(timeString(600), '10:00.00');
});

test('a Classic win shows the win title, a counted time/best/style and the NEXT track name', () => {
  const view = resultView(race(), finished({ record: true, next: 'neon' }));
  assert.equal(view.title, t('overlay.winTitle'));
  assert.ok(view.copy.startsWith(t('overlay.recordCopy')));
  assert.equal(view.nextTrack, 'Neon Downtown');
  assert.match(view.stats, /01:01\.50/);
  assert.deepEqual(view.counts.map(count => count.value), [61.5, 61.5, 480]);
  assert.match(view.style.aria, /2/);
});

test('a missed checkpoint run explains the gates instead of a podium', () => {
  const view = resultView(race({ mode: 'checkpoint', checkpoint: { passed: 3, gates: [{}, {}, {}, {}, {}], perfect: 1 },
    result: { success: false, position: 1, time: 40, collisions: 0 } }), finished());
  assert.equal(view.title, t('mode.checkpointFailed'));
  assert.match(view.stats, /3 \/ 5/);
  assert.deepEqual(view.counts, []);
  assert.equal(view.style, undefined);
});

test('a stunt heat with time left offers the next heat; the final heat shows the medal row', () => {
  const stunt = { duration: 60, elapsed: 20, score: 300.4, heats: 1, maxCombo: 4, airTime: 3, trackId: 'coast' };
  const heat = resultView(race({ mode: 'stunt', result: { endReason: 'route', time: 20, success: true } }), finished({ stunt, best: 0 }));
  assert.equal(heat.title, t('mode.stuntHeatEnd'));
  assert.equal(heat.nextStage, t('mode.stuntNext', { sec: 40 }));
  assert.doesNotMatch(heat.stats, new RegExp(t('mode.stuntMedal')));
  const last = resultView(race({ mode: 'stunt', result: { endReason: 'time', time: 40, success: true } }), finished({ stunt: { ...stunt, elapsed: 60 }, best: 300 }));
  assert.equal(last.title, t('mode.stuntComplete'));
  assert.match(last.stats, new RegExp(t('mode.stuntMedal')));
});

test('Triple burst is named once, has its dedicated icon, and does not show for other awards', () => {
  try {
    for (const locale of ['en', 'zh-TW']) {
      setLocale(locale);
      const view = resultView(race(), finished({ medals: ['first-win', 'nitro-chain'] }));
      const label = t('medal.nitro-chain');
      assert.equal(view.copy.split(label).length - 1, 1);
      assert.equal(view.medalIcon, 'nitro-chain');
      assert.equal(resultView(race(), finished({ medals: ['first-win'] })).medalIcon, undefined);
    }
  } finally { setLocale('en'); }
});

test('the results summary paints a legible Triple burst badge and clears it on the next race', () => {
  const previous = globalThis.document;
  const nodes = new Map();
  const node = () => ({
    dataset: {}, children: [], _text: '',
    set textContent(value) { this._text = value; this.children = []; },
    get textContent() { return this._text; },
    querySelectorAll: () => [], addEventListener() {}, replaceChildren() {},
    append(...elements) { this.children.push(...elements); },
  });
  globalThis.document = { createElement: node, querySelector(selector) {
    if (!nodes.has(selector)) nodes.set(selector, node());
    return nodes.get(selector);
  } };
  try {
    const render = setupResultScreen();
    const summary = document.querySelector('#overlay-copy');
    const view = resultView(race(), finished({ medals: ['nitro-chain'] }));
    render({ ...view, style: undefined, counts: [] });
    assert.equal(summary.children.length, 1);
    const [badge] = summary.children;
    assert.equal(badge.className, 'result-career-medal');
    assert.equal(badge.alt, '');
    assert.equal(badge.width, 28);
    assert.equal(badge.height, 28);
    assert.match(badge.src, /hud-nitro@3x\.webp$/);
    render({ ...view, style: undefined, medalIcon: undefined, counts: [] });
    assert.deepEqual(summary.children, []);
  } finally { globalThis.document = previous; }
});

test('new personal awards are announced in both languages separately from Career', () => {
  for (const [locale, label] of [['en', 'Clean time trial'], ['zh-TW', '零碰撞計時']]) {
    setLocale(locale);
    const view = resultView(race({ mode: 'time' }), finished({ challengeMedals: ['time-clean'] }));
    assert.ok(view.copy.includes(label), view.copy);
    const repeat = resultView(race({ mode: 'time' }), finished({ challengeMedals: [] }));
    assert.ok(!repeat.copy.includes(label));
  }
  setLocale('en');
});

test('Wave 3 Classic podium shows a bilingual placement badge without creating an award', () => {
  setLocale('en');
  const first = resultView(race({ rivals: Array.from({ length: 7 }, () => ({})) }), finished());
  assert.match(first.stats, /Placement badge \(display only\)/);
  assert.match(first.stats, />Gold</);
  assert.match(first.stats, /trophy-gold@3x\.webp/);
  assert.match(first.stats, /width="96" height="96" alt=""/);
  const third = resultView(race({ result: { ...race().result, position: 3 } }), finished());
  assert.match(third.stats, />Bronze</);
  assert.match(third.stats, /trophy-bronze@3x\.webp/);
  const missed = resultView(race({ result: { ...race().result, position: 4 } }), finished());
  assert.doesNotMatch(missed.stats, /Placement badge/);
  assert.doesNotMatch(missed.stats, /result-trophy-art/);
  const timed = resultView(race({ mode: 'time' }), finished());
  assert.doesNotMatch(timed.stats, /Placement badge/);
  setLocale('zh-TW');
  const chinese = resultView(race(), finished());
  assert.match(chinese.stats, /完賽名次徽章（僅展示）/);
  assert.match(chinese.stats, />金牌</);
  setLocale('en');
});

test('NEXT names the unlocked track and the result stats in the chosen language', () => {
  setLocale('zh-TW');
  const view = resultView(race(), finished({ next: 'neon' }));
  setLocale('en');
  assert.equal(view.nextTrack, '霓虹都會');
  assert.match(view.stats, /你的時間/);
});

test('result count-up only writes changed display values and always reaches the final totals', () => {
  const observed = () => {
    let text = '', writes = 0;
    return { get textContent() { return text; }, set textContent(value) { text = value; writes++; }, get writes() { return writes; } };
  };
  const rows = [observed(), observed(), observed()];
  const counts = rows.map((element, i) => ({ element, value: [61.5, 60.25, 480][i], format: i < 2 ? timeString : value => String(Math.round(value)) }));
  animateResultCounts(counts, 0);
  for (let i = 0; i < 100; i++) animateResultCounts(counts, 0);
  assert.deepEqual(rows.map(row => row.writes), [1, 1, 1]);
  animateResultCounts(counts, 1);
  assert.deepEqual(rows.map(row => row.textContent), ['01:01.50', '01:00.25', '480']);
  for (let i = 0; i < 100; i++) animateResultCounts(counts, 1);
  assert.deepEqual(rows.map(row => row.writes), [2, 2, 2]);
});

test('solo result does not show a competitive field denominator in either locale', () => {
  try {
    for (const locale of ['en', 'zh-TW']) {
      setLocale(locale);
      const solo = resultView(race({ mode: 'time', rivals: [] }), finished());
      assert.ok(solo.stats.includes('<strong>' + t('mode.solo') + '</strong>'));
      assert.doesNotMatch(solo.stats, /<small> \/ 1<\/small>/);
      assert.equal(solo.counts.length, 3);
      const ranked = resultView(race({ rivals: [{}, {}, {}] }), finished());
      assert.ok(ranked.stats.includes('<strong>1<small> / 4</small></strong>'));
    }
  } finally { setLocale('en'); }
});

test('phase text releases completed race and count references when leaving results', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const body = main.slice(main.indexOf('function phaseText()'), main.indexOf('\nfunction updateUI('));
  const fixture = new Function(`
    let race = { phase: 'finished' }, lastResult = { race }, resultCounts = [];
    let renders = 0, clears = 0;
    const clearWave3DemoResults = () => { clears++; };
    const ui = new Proxy({}, { get: () => ({ setAttribute() {} }) });
    const t = key => key, tutorial = false;
    const overlayActions = { relabelPause() {} };
    const resultView = (race, result) => result;
    const renderResult = result => { renders++; return [{ element: {} }]; };
    ${body}
    return { update: phaseText, phase: value => { race.phase = value; },
      refs: () => [lastResult, resultCounts.length, renders], clears: () => clears };
  `)();
  fixture.update();
  fixture.update();
  assert.ok(fixture.refs()[0]);
  assert.deepEqual(fixture.refs().slice(1), [1, 2], 'locale rerender retains current result');
  fixture.phase('ready');
  fixture.update();
  assert.deepEqual(fixture.refs(), [undefined, 0, 2]);
  fixture.phase('racing');
  fixture.update();
  assert.deepEqual(fixture.refs(), [undefined, 0, 2]);
  assert.equal(fixture.clears(), 1, 'only the results exit releases its receipt session');
});

test('count-up reports completion so the frame loop can release result nodes', () => {
  const element = { textContent: '' };
  let formats = 0;
  const counts = [{ element, value: 123, format(value) { formats++; return String(Math.round(value)); } }];
  assert.equal(animateResultCounts(counts, .5), false);
  assert.equal(animateResultCounts(counts, 1), true);
  assert.equal(element.textContent, '123');
  assert.equal(formats, 2);
  assert.equal(animateResultCounts([], .1), true);
});
test('result outcome uses actual race success and ranked finish, never fake podium data', () => {
  assert.equal(resultView(race(), finished()).outcome, 'victory');
  assert.equal(resultView(race({ rivals: [] }), finished()).outcome, 'complete');
  assert.equal(resultView(race({ result: { ...race().result, position: 2 } }), finished()).outcome, 'complete');
  assert.equal(resultView(race({ mode: 'time', result: { ...race().result, success: false } }), finished()).outcome, 'failed');
  assert.equal(resultView(race({ mode: 'time' }), finished()).outcome, 'complete');
});


test('portrait results reparent live details without losing controls or focus on rotation', () => {
  let focused;
  class Element {
    constructor(id) { this.id = id; this.children = []; this.dataset = {}; this.attributes = new Map(); this.listeners = new Map(); this.hidden = false; }
    detach(node) {
      if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1);
      node.parent = this;
    }
    append(...nodes) { for (const node of nodes) { this.detach(node); this.children.push(node); } }
    prepend(node) { this.detach(node); this.children.unshift(node); }
    after(node) {
      const parent = this.parent;
      parent.detach(node);
      parent.children.splice(parent.children.indexOf(this) + 1, 0, node);
    }
    contains(node) { return this === node || this.children.some(child => child.contains(node)); }
    hasAttribute(attribute) { return this.attributes.has(attribute); }
    toggleAttribute(attribute, force) { if (force) this.attributes.set(attribute, ''); else this.attributes.delete(attribute); }
    addEventListener(type, listener) { this.listeners.set(type, listener); }
    focus(options) { focused = this; this.focusOptions = options; }
  }
  const ids = [
    'race-overlay', 'result-reader', 'result-rewards', 'result-cloud', 'overlay-copy', 'result-standings', 'resume-button',
    'again-button', 'pause-leave', 'photo-open', 'pause-button', 'pause-overlay-close', 'pause-route-map', 'next-stage', 'next-button',
    'choose-track', 'result-links',
  ];
  const nodes = Object.fromEntries(ids.map(id => [id, new Element(id)]));
  const overlay = nodes['race-overlay'], reader = nodes['result-reader'], reward = nodes['result-rewards'], cloud = nodes['result-cloud'];
  const summary = new Element('summary'), actions = new Element('actions'), buttons = new Element('buttons');
  const login = new Element('login');
  overlay.querySelector = selector => ({ '.overlay-summary': summary, '.overlay-actions': actions })[selector];
  overlay.append(reader, summary, actions);
  actions.append(reward, buttons, cloud);
  cloud.append(login);
  reader.hidden = true;
  const media = Object.assign(new EventTarget(), { matches: true });
  const window = new EventTarget();
  let finished = true, folded = false;
  const globals = {
    document: {
      get activeElement() { return focused; },
      getElementById: id => nodes[id],
      body: { matches: () => finished && !folded },
    },
    window, HTMLElement: Element,
    matchMedia: query => query.includes('orientation: portrait') ? media : Object.assign(new EventTarget(), { matches: false }),
  };
  const original = Object.fromEntries(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, value });
  try {
    login.focus();
    const controls = setupOverlayActions();
    let resumed = 0;
    nodes['resume-button'].click = () => resumed++;
    nodes['pause-overlay-close'].listeners.get('click')();
    assert.equal(resumed, 1);
    controls.finish({ next: 'neon', series: {} }, { mode: 'classic' });
    assert.deepEqual(reader.children, [summary, reward, cloud]);
    assert.deepEqual(actions.children, [buttons]);
    assert.equal(focused, login);
    assert.equal(reader.hidden, false);
    assert.equal(overlay.hasAttribute('data-result-reader'), true);
    const onReaderKey = reader.listeners.get('keydown');
    let intercepted = 0;
    for (const key of ['ArrowDown', 'End', ' ', 'Enter'])
      onReaderKey({ target: reader, key, stopPropagation: () => intercepted++ });
    onReaderKey({ target: reader, key: 'Tab', stopPropagation: () => intercepted++ });
    onReaderKey({ target: login, key: 'Enter', stopPropagation: () => intercepted++ });
    assert.equal(intercepted, 4);
    Object.assign(reader, { scrollHeight: 500, clientHeight: 100, scrollTop: 0 });
    let prevented = 0;
    const pressReader = (key, modifiers = {}) => onReaderKey({
      target: reader, key, stopPropagation() {}, preventDefault: () => prevented++, ...modifiers,
    });
    pressReader('ArrowDown');
    assert.equal(reader.scrollTop, 40);
    pressReader('ArrowUp');
    assert.equal(reader.scrollTop, 0);
    pressReader('End');
    assert.equal(reader.scrollTop, 400);
    pressReader('Home');
    assert.equal(reader.scrollTop, 0);
    pressReader('ArrowDown', { ctrlKey: true });
    assert.equal(reader.scrollTop, 0);
    assert.equal(prevented, 4);
    reader.scrollTop = 172;
    controls.focus();
    assert.equal(focused, nodes['next-button']);
    assert.equal(reader.scrollTop, 0);
    login.focus();
    media.matches = false;
    media.dispatchEvent(new Event('change'));
    assert.deepEqual(actions.children, [reward, buttons, cloud]);
    assert.equal(summary.parent, overlay);
    assert.equal(reader.hidden, true);
    assert.deepEqual(login.focusOptions, { preventScroll: true });
    assert.equal(focused, login);

    media.matches = true;
    folded = true;
    window.dispatchEvent(new Event('foldablelayoutchange'));
    assert.equal(reader.hidden, true);
    folded = false;
    window.dispatchEvent(new Event('foldablelayoutchange'));
    assert.deepEqual(reader.children, [summary, reward, cloud]);
    finished = false;
    media.dispatchEvent(new Event('change'));
    assert.deepEqual(actions.children, [reward, buttons, cloud]);
    assert.equal(focused, login);
  } finally {
    for (const [key, descriptor] of Object.entries(original)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});

test('any newly unlocked car offers the Garage link, not only the GT', () => {
  assert.equal(resultView(race(), finished({ unlockedCar: true })).unlockedCar, true);
  assert.equal(resultView(race(), finished()).unlockedCar, undefined);
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /unlockedCar: settled\.unlockedCars\.length > 0 \|\| undefined/);
  assert.doesNotMatch(main, /unlockedCars\.includes\('crimson-gt'\)/);
});
