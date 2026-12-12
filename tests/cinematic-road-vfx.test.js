import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Group, Mesh, Scene, Vector3 } from 'three';
import { createAeroVFX } from '../src/aero-vfx.js';
import { createEffects } from '../src/effects.js';
import { createCinematicRehearsal } from '../src/cinematic-rehearsal.ts';
import { openingLocation } from '../src/cinematic-locations.ts';
import { OPENING } from '../src/cinematic-shots.ts';
import { vfxSettings } from '../src/vfx-settings.ts';

// Film time of a moment inside a shot, so retiming the table moves the sample with it.
const filmMs = (id, ms) => OPENING.slice(0, OPENING.findIndex(shot => shot.id === id)).reduce((sum, shot) => sum + shot.ms, 0) + ms;

test('opening NITRO reuses the rear-port renderer without advancing a real race', () => {
  const road = createCinematicRehearsal().road(openingLocation(filmMs('08-nitro', 600)));
  const scene = new Scene(), vehicle = new Group(), origin = new Vector3();
  vehicle.userData.body = new Mesh(new BoxGeometry(2, 1, 4));
  const aero = createAeroVFX(scene, vehicle);
  const opts = vfxSettings({ quality: 'low', enabled: true, airflow: false });
  const pure = [road.phase, road.elapsed, road.player.nitroTime];
  assert.equal(aero.update(road, .1, origin, opts, false).strength, 0, 'ordinary Home remains idle');
  assert.ok(aero.update(road, .1, origin, opts, false, null, false, false, true).strength > .5, 'cinematic boost lights the existing plume');
  assert.deepEqual([road.phase, road.elapsed, road.player.nitroTime], pure);
  assert.equal(aero.update(road, .1, origin, { ...opts, enabled: false }, false, null, false, false, true).strength, 0);
  aero.reset();
  assert.equal(aero.update(road, .1, origin, opts, true, null, false, false, true).strength, 0);
});

test('Tokyo rehearsal can emit low-tier tyre mist without drawing gameplay markers', () => {
  const dpr = globalThis.devicePixelRatio;
  globalThis.devicePixelRatio = 1;
  try {
    const road = createCinematicRehearsal().road(openingLocation(filmMs('07-drift', 500)));
    const scene = new Scene(), effects = createEffects(scene, () => 0);
    const mist = scene.children.find(node => node.isPoints).geometry.attributes.alpha.array;
    const opts = vfxSettings({ quality: 'low', enabled: true });
    const standIn = new Group();
    standIn.userData.jets = { visible: false };
    const draw = (reduced, rehearsal) => effects.update(road, .1, 0, true, reduced, [standIn, standIn], opts, null, false, rehearsal);
    draw(false, false);
    assert.equal(mist.some(a => a > 0), false, 'Home preview must not emit tyre mist');
    draw(true, true);
    assert.equal(mist.some(a => a > 0), false, 'reduced motion suppresses the rehearsal effect');
    draw(false, true);
    assert.ok(mist.some(a => a > 0), 'the rehearsal emits the same bounded mist');
    const rings = scene.getObjectByName('Race rings');
    assert.ok(rings.userData.drawn.length === 0 && rings.children.every(child => !child.visible), 'no gameplay gate is drawn over the shot');
    assert.deepEqual([road.phase, road.elapsed], ['ready', 0]);
    effects.reset();
  } finally {
    if (dpr === undefined) delete globalThis.devicePixelRatio;
    else globalThis.devicePixelRatio = dpr;
  }
});
