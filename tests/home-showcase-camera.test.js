import test from 'node:test';
import assert from 'node:assert/strict';
import { createHomeShowcaseCamera } from '../src/home-showcase-camera.ts';
import { COAST_HERO_CLOSE_QUERY, COAST_HERO_POSES } from '../src/track-preview.ts';

function rig(enabled, matching) {
  const canvas = new EventTarget();
  canvas.dataset = {};
  const camera = { aspect: 1.6, filmOffset: 0, getFilmWidth: () => 35 };
  const queries = [];
  const update = createHomeShowcaseCamera(canvas, camera, enabled, query => {
    queries.push(query);
    return { get matches() { return matching(query); } };
  });
  return { update, canvas, camera, queries };
}

test('the Home camera allocates media queries once and resets before the race', () => {
  const { update, canvas, camera, queries } = rig(true, query => query.includes('pointer: fine'));
  const drive = { enabled: true, airflow: false, view: 'drive', homeHero: true };
  let changes = 0;
  canvas.addEventListener('home-hero-change', () => changes++);
  const coast = update('coast', drive, true, false, false, false);
  assert.equal(coast.heroPose, COAST_HERO_POSES.close);
  assert.equal(coast.homeFov, 42);
  assert.notEqual(camera.filmOffset, 0);
  assert.equal(canvas.dataset.homeHero, 'true');
  assert.equal(update('coast', drive, true, false, false, false), coast);
  assert.equal(changes, 1);
  assert.equal(queries.length, 4);
  const race = update('coast', drive, false, false, false, false);
  assert.equal(race.heroPose, null);
  assert.equal(camera.filmOffset, 0);
  assert.equal(canvas.dataset.homeHero, 'false');
  assert.equal(changes, 2);
});

test('explicit Drive, foldables, Garage and snapshots keep their scopes', () => {
  const { update, canvas } = rig(true, query => query.includes('orientation: portrait'));
  const drive = { enabled: true, airflow: false, view: 'drive', homeHero: true };
  const portrait = update('coast', drive, true, false, false, true);
  assert.equal(portrait.heroPose, COAST_HERO_POSES.portrait);
  assert.equal(portrait.portraitShift, .211);
  assert.equal(canvas.dataset.homeHero, undefined);
  assert.equal(update('coast', { ...drive, homeHero: false }, true, false, false, false).heroPose, null);
  assert.equal(update('canyon', { ...drive, view: 'front' }, true, false, false, false).heroPose, null);
  assert.equal(update('coast', drive, true, false, true, false).heroPose, null);
  assert.equal(update('coast', drive, true, true, false, false).homeStage, false);
  assert.equal(update('coast', { ...drive, airflow: true }, true, false, false, false).homeStage, false);
  const legacy = rig(false, () => true);
  assert.equal(legacy.update('coast', drive, true, false, false, false).heroPose, null);
  assert.equal(legacy.queries.length, 0);
});

// Curated landmark tracks (2026-12-05) and Coming Soon stages skipped the fit, so the car sat behind the Start deck.
test('every Home stage in Drive fits the player clear of the panels; the Garage and other views do not', () => {
  const { update } = rig(true, () => false);
  const drive = { enabled: true, airflow: false, view: 'drive', homeHero: true };
  for (const id of ['coast', 'tokyo', 'alpine', 'spiral', 'canyon', 'future-track'])
    assert.equal(update(id, drive, true, false, false, false).homeFit, true, id);
  const comingSoon = update('coast', drive, true, false, false, false, true);
  assert.equal(comingSoon.homeStage, false, 'a Coming Soon stage keeps its own camera');
  assert.equal(comingSoon.homeFit, true, 'and is fitted like every other Home stage');
  assert.equal(update('coast', drive, true, true, false, false, true).homeFit, false, 'the Garage centres its car instead');
  assert.equal(update('coast', drive, false, false, false, false).homeFit, false);
  assert.equal(update('coast', { ...drive, view: 'orbit' }, true, false, false, false).homeFit, false);
  assert.equal(update('coast', { ...drive, homeHero: false }, true, false, false, false).homeFit, false);
  assert.equal(rig(false, () => true).update('coast', drive, true, false, false, false).homeFit, false);
});

// Owner, 2026-12-10: every track opens on Coast's front three-quarter hero, in front of its own scene and landmark.
test('every track and Coming Soon stage opens on the hero camera; only Coast paints the showroom plate', () => {
  const { update, canvas } = rig(true, query => query.includes('pointer: fine'));
  const drive = { enabled: true, airflow: false, view: 'drive', homeHero: true };
  for (const id of ['coast', 'tokyo', 'alpine', 'taipei', 'spiral', 'cosmic', 'canyon', 'future-track']) {
    const frame = update(id, drive, true, false, false, false);
    assert.equal(frame.heroPose, COAST_HERO_POSES.close, id);
    assert.equal(frame.homeFov, 42, id);
    assert.equal(frame.showroom, id === 'coast', id);
    assert.equal(canvas.dataset.homeHero, 'true', id);
  }
  const comingSoon = update('coast', drive, true, false, false, false, true);
  assert.equal(comingSoon.heroPose, COAST_HERO_POSES.close, 'a Coming Soon stage opens on the hero too');
  assert.equal(comingSoon.showroom, false, 'in front of its own scene, not the Coast plate');
  assert.equal(update('tokyo', { ...drive, airflow: true }, true, false, false, false).heroPose, null, 'AIRFLOW keeps the chase');
});

test('a track whose landmark the hero cannot frame keeps the fitted chase (Harbor beacon, Coast lighthouse)', () => {
  const { update } = rig(true, query => query.includes('pointer: fine'));
  for (const id of ['harbor-circuit', 'coastal']) {
    const frame = update(id, { enabled: true, airflow: false, view: 'drive', homeHero: true }, true, false, false, false);
    assert.equal(frame.heroPose, null, id);
    assert.equal(frame.homeFit, true, 'the chase is still fitted clear of the panels, landmark kept');
    assert.equal(frame.showroom, false, id);
  }
});

test('shorter desktop Home keeps the roomier fallback when the close query is unavailable', () => {
  const { update } = rig(true, query => query.includes('pointer: fine') && query !== COAST_HERO_CLOSE_QUERY);
  const drive = { enabled: true, airflow: false, view: 'drive', homeHero: true };
  assert.equal(update('coast', drive, true, false, false, false).heroPose, COAST_HERO_POSES.desktop);
});

test('authored Coming Soon review shots keep their original camera rather than the Home fit', () => {
  const { update, canvas, camera } = rig(true, query => query.includes('pointer: fine'));
  const drive = { enabled: true, airflow: false, view: 'drive', homeHero: true };
  const shot = update('coast', drive, true, false, false, false, true, true);
  assert.equal(shot.heroPose, null);
  assert.equal(shot.homeFit, false);
  assert.equal(shot.homeFov, 50);
  assert.equal(camera.filmOffset, 0);
  assert.equal(canvas.dataset.homeHero, 'false');
  const normalCard = update('coast', drive, true, false, false, false, true);
  assert.equal(normalCard.heroPose, COAST_HERO_POSES.close);
  assert.equal(normalCard.homeFit, true);
  assert.equal(canvas.dataset.homeHero, 'true');
});
