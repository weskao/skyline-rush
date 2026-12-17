import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { effectScope } from 'vue';
import { defaultGarageCamera, dragGarageCamera, garageSectionCamera } from '../src/garage-camera.ts';
import { followGarageEffect } from '../src/garage-effect-camera.ts';
import { followGarageWheelCloseup } from '../src/garage-wheel-closeup.ts';
import { garageEffectFocus, garageSectionView } from '../src/garage-view-state.ts';
import { setAttributeIfChanged, setHiddenIfChanged } from '../src/hud-dom.ts';

function source(path, start, end) {
  const raw = readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');
  const from = raw.indexOf(start), to = raw.indexOf(end, from);
  assert.ok(from >= 0 && to > from);
  return stripTypeScriptTypes(raw.slice(from, to));
}

function garageNavigationFixture({ section, catalog, demo, wave3DemoEnabled, clearCatalogInspection = () => {} }) {
  return new Function('section', 'catalog', 'demo', 'wave3DemoEnabled', 'clearCatalogInspection',
    source('GaragePanel.vue', 'function selectSection(', 'const storeIcon') + '\nreturn {selectSection,resetGarage};')
    (section, catalog, demo, wave3DemoEnabled, clearCatalogInspection);
}

test('Garage repeat navigation preserves the catalog scroll and ignores an old close task', () => {
  let navigations = 0;
  const section = { value: 'store' }, catalog = { value: { scrollTop: 123 } };
  let demoPage = 'store';
  const demo = { value: { navigate(next, interactive = true) {
    if (demoPage === next) return;
    demoPage = next;
    if (interactive) navigations++;
  } } };
  let pendingInspection = true, cleared = 0;
  const fixture = garageNavigationFixture({ section, catalog, demo, wave3DemoEnabled: true,
    clearCatalogInspection() { pendingInspection = false; cleared++; } });
  fixture.selectSection('store');
  assert.equal(navigations, 0);
  assert.equal(catalog.value.scrollTop, 123);
  fixture.selectSection('paints');
  assert.equal(pendingInspection, false);
  assert.deepEqual([section.value, catalog.value.scrollTop], ['paints', 0]);
  catalog.value.scrollTop = 65;
  const beforeClose = cleared;
  fixture.resetGarage({ currentTarget: { open: true } });
  assert.deepEqual([section.value, catalog.value.scrollTop], ['paints', 65]);
  assert.equal(cleared, beforeClose, 'stale close must not clear a live preview return');
  fixture.resetGarage({ currentTarget: { open: false } });
  assert.deepEqual([section.value, catalog.value.scrollTop], ['cars', 0]);
  assert.equal(cleared, beforeClose + 1);
  catalog.value.scrollTop = 35;
  fixture.resetGarage({ currentTarget: { open: false } });
  assert.equal(catalog.value.scrollTop, 0);
});

for (const category of ['store', 'collection']) test('Garage reopens ' + category + ' after its nested demo menu', () => {
  const section = { value: category }, page = { value: category };
  const catalog = { value: { scrollTop: 123 } }, collectionItem = { value: undefined }, storeItem = { value: undefined };
  const screen = { value: { closest: () => catalog.value, focus() {} } };
  let cues = 0;
  const navigate = new Function('page', 'collectionItem', 'storeItem', 'emit', 'props', 'nextTick', 'screen', 'cue',
    source('Wave3DemoEntry.vue', 'function navigate(', 'function openCollection') + '\nreturn navigate;')
    (page, collectionItem, storeItem, (_, next) => { if (next !== 'home') section.value = next; },
      { embedded: true }, cb => cb(), screen, () => cues++);
  const demo = { value: { navigate } };
  const { selectSection: select } = garageNavigationFixture({ section, catalog, demo, wave3DemoEnabled: true });
  select(category);
  assert.deepEqual([page.value, catalog.value.scrollTop, cues], [category, 123, 0]);
  navigate('home');
  assert.equal(section.value, category);
  select(category);
  assert.deepEqual([page.value, catalog.value.scrollTop, cues], [category, 0, 2]);
  catalog.value.scrollTop = 87;
  select(category);
  assert.deepEqual([page.value, catalog.value.scrollTop, cues], [category, 87, 2]);
});

test('Garage category selection and effect focus preserve the Studio camera', () => {
  const scope = effectScope();
  const section = garageSectionView, initialSection = section.value;
  const initialEffect = garageEffectFocus.value;
  const catalog = { value: { scrollTop: 123 } };
  section.value = 'paints';
  const screen = Object.assign(new EventTarget(), { open: true }), studio = { page: 'studio' };
  const adjusted = dragGarageCamera(defaultGarageCamera(), 75, 15);
  let applied = 0, refreshes = 0;
  const { selectSection } = garageNavigationFixture({ section, catalog, demo: { value: null }, wave3DemoEnabled: false });
  try {
    const camera = scope.run(() => new Function('garageSectionView', 'garageScreen', 'garageStudioView',
      'garageSectionCamera', 'followGarageEffect', 'followGarageWheelCloseup', 'refreshGaragePresentation', 'initial', 'onApply',
      'let camera = initial; function setCamera(next) { camera = next; onApply(); }\n' +
      source('garage-ui.ts', '  function followSection(', '  function equipPaint') + '\nreturn () => camera;')
      (section, screen, studio, garageSectionCamera, followGarageEffect, followGarageWheelCloseup,
        () => refreshes++, adjusted, () => applied++));
    selectSection('paints');
    assert.equal(camera(), adjusted);
    assert.equal(applied, 0);
    assert.equal(catalog.value.scrollTop, 123);
    selectSection('effects');
    assert.equal(applied, 0);
    assert.equal(camera(), adjusted);
    assert.equal(catalog.value.scrollTop, 0);
    for (const effect of ['drift-trail', 'thruster', 'airflow']) garageEffectFocus.value = effect;
    assert.equal(applied, 0, 'an effect tab or card keeps the manual camera');
    assert.equal(refreshes, 0, 'ordinary category navigation does not start a wheel refresh');
    assert.equal(camera(), adjusted);
    selectSection('effects');
    assert.equal(applied, 0);
    assert.equal(camera(), adjusted);
    studio.page = 'home';
    selectSection('cars');
    assert.equal(applied, 0);
    assert.equal(camera(), adjusted);
    studio.page = 'studio';
    screen.open = false;
    selectSection('paints');
    assert.equal(applied, 0);
    assert.equal(camera(), adjusted);
  } finally {
    scope.stop();
    section.value = initialSection;
    garageEffectFocus.value = initialEffect;
  }
});

test('unchanged track download card emits no DOM writes but progress, locale and ready state still update', () => {
  let writes = 0, status = 'downloading', progress = { done: 1, total: 5 }, zh = false;
  function prop(object, key, value) {
    Object.defineProperty(object, key, { get: () => value, set: next => { writes++; value = next; } });
  }
  function node() {
    const attrs = new Map();
    const element = {
      getAttribute: key => attrs.get(key) ?? null,
      setAttribute: (key, value) => { writes++; attrs.set(key, value); },
      dataset: new Proxy({}, { set(object, key, value) { writes++; object[key] = value; return true; } }),
    };
    for (const [key, value] of [['hidden', false], ['disabled', false], ['title', '']]) prop(element, key, value);
    return element;
  }
  const control = node(), card = node(), circle = { style: {} };
  prop(circle.style, 'strokeDashoffset', '');
  control.querySelector = () => circle;
  card.parentElement = { querySelector: () => control };
  const paint = new Function('RING', 'idOf', 'packFor', 'stateFor', 'busy', 'batch', 'trackPackStateLabel',
    'chinese', 'labelOf', 'setAttributeIfChanged', 'setHiddenIfChanged',
    source('track-pack-ui.ts', '  function ring(', '  function paintSelection') + '\nreturn paintCard;')
    (100, () => 'coast', () => ({ version: '1' }), () => status, { get: () => ({ progress }) }, null,
      (state, chinese) => chinese ? '下載中' : state, () => zh, () => 'Coast', setAttributeIfChanged, setHiddenIfChanged);
  paint(card);
  writes = 0;
  for (let i = 0; i < 100; i++) paint(card);
  assert.equal(writes, 0);
  progress = { done: 2, total: 5 };
  paint(card);
  assert.equal(control.dataset.packProgress, '40');
  assert.equal(circle.style.strokeDashoffset, '60');
  assert.match(control.title, /40%/);
  zh = true;
  paint(card);
  assert.match(control.title, /下載中/);
  status = 'ready';
  paint(card);
  assert.ok(control.hidden && control.disabled);
  assert.equal(control.dataset.packProgress, '100');
});

test('chooser stage reuses pack state during a visit and invalidates hidden size work on close', () => {
  const raw = readFileSync(new URL('../src/track-pack-ui.ts', import.meta.url), 'utf8');
  const method = raw.match(/    stage\(id: string \| null\): void \{([^\n]+)\},/);
  assert.ok(method);
  let refreshes = 0, sizes = 0, paints = 0, cancelled = 0;
  const ui = new Function('refresh', 'refreshSelectedSize', 'paintSelection', 'cancelSelectedSize',
    'let selectedId = null, selectedSize = null; return {stage(id) {' + method[1] + '}, state:()=>selectedId}')
    (() => refreshes++, () => sizes++, () => paints++, () => cancelled++);
  ui.stage('coast');
  assert.equal(refreshes, 1);
  ui.stage('neon'); ui.stage('neon');
  assert.deepEqual([refreshes, sizes, ui.state(), cancelled], [1, 1, 'neon', 2]);
  ui.stage(null); ui.stage(null);
  assert.deepEqual([refreshes, sizes, ui.state(), cancelled], [1, 1, null, 3]);
  ui.stage('coast');
  assert.deepEqual([refreshes, sizes, ui.state(), cancelled], [2, 1, 'coast', 4]);
});

test('restaging an unchanged track does not rewrite its accessibility state', () => {
  let writes = 0, current = 'coast';
  const card = id => {
    const attrs = new Map();
    return {
      id,
      getAttribute: key => attrs.get(key) ?? null,
      setAttribute: (key, value) => { writes++; attrs.set(key, value); },
      removeAttribute: key => { writes++; attrs.delete(key); },
      hasAttribute: key => attrs.has(key),
    };
  };
  const coast = card('coast'), neon = card('neon'), cards = [coast, neon];
  const stage = new Function('card', 'cards', 'trackId', 'getTrack', 'setAttributeIfChanged',
    source('race-lobby-ui.ts', '    const activeTrack = getTrack();', '    syncTrackTeaser('));
  const select = target => stage(target, cards, option => option.id, () => current, setAttributeIfChanged);
  select(coast);
  writes = 0;
  select(coast);
  assert.equal(writes, 0);
  current = 'neon';
  select(neon);
  assert.equal(writes, 4);
  assert.deepEqual(cards.map(option => [option.getAttribute('aria-current'), option.getAttribute('aria-pressed')]),
    [[null, 'false'], ['true', 'true']]);
});
