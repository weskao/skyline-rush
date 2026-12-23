// The Solar Vortex GT wears its own raised sun vortex, and black straps with yellow stitching. The scan came with another
// maker's raised emblems and red straps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { decodePngRgba } from './helpers/png-rgba.js';
import { LODS, cast, loadSolar, worldTriangles } from './helpers/solar-cockpit.js';
import { PAINTS, paintCarModel } from '../src/appearance.ts';

const CAR = new URL('../assets-src/cars/solar-vortex-gt/', import.meta.url);
// Game frame. Same centres and directions as NOSE and TAIL in badge.py, with a reach inside the cleared panel and
// the radius of the emblem's disc.
const BADGES = [
  ['nose', [0, .672, -2.196], [0, .515, .857], [0, -.857, .515], .07, .1],
  ['tail', [0, .9053, 2.3935], [0, .893, -.45], [0, -.45, -.893], .045, .052],
];

for (const [lod, url] of LODS) test(`${lod}: both badges lie on smooth panels, with no raised emblem`, async () => {
  const body = (await loadSolar(url)).getObjectByName('body');
  for (const [name, centre, up, inward, reach] of BADGES) {
    for (let s = -reach; s <= reach; s += .014) {
      const depth = [];
      for (let x = -.09; x <= .0901; x += .01) {
        const from = new Vector3(...centre).addScaledVector(new Vector3(...up), s).addScaledVector(new Vector3(...inward), -.2);
        const hit = cast(body, [x, from.y, from.z], inward, .4);
        assert.ok(hit, `${name}: hole in the panel at ${x.toFixed(2)}, ${s.toFixed(3)}`);
        depth.push(hit.distance);
      }
      for (let i = 1; i < depth.length - 1; i++) {
        const step = Math.abs(depth[i - 1] - 2 * depth[i] + depth[i + 1]);
        assert.ok(step < .008, `${name}: ${(step * 1000).toFixed(1)} mm of relief`);
      }
    }
  }
});

for (const [lod, url] of LODS) test(`${lod}: the nose and tail wear the raised sun vortex, and no paint recolours it`, async () => {
  const car = await loadSolar(url), body = car.getObjectByName('body'), emblem = car.getObjectByName('solar_emblem');
  assert.ok(emblem?.isMesh, 'one emblem mesh, one draw');
  assert.ok(emblem.material.map && emblem.material.emissiveMap, 'the flames keep their colour at night');
  for (const [name, centre, up, inward, , radius] of BADGES) {
    const rise = new Vector3(...up).normalize(), dir = new Vector3(...inward).normalize();
    const right = new Vector3().crossVectors(dir, rise); // of the person looking at the badge
    const at = (mesh, a, b) => cast(mesh, new Vector3(...centre).addScaledVector(right, a * radius)
      .addScaledVector(rise, b * radius).addScaledVector(dir, -.2).toArray(), inward, .4);
    for (let r = .06; r < .97; r += .06) for (let i = 0; i < 36; i++) {
      const a = r * Math.cos(i * Math.PI / 18), b = r * Math.sin(i * Math.PI / 18);
      const mark = at(emblem, a, b), shell = at(body, a, b);
      assert.ok(mark && shell, `${name}: hole at ${a.toFixed(2)}, ${b.toFixed(2)}`);
      const proud = (shell.distance - mark.distance) * 1000;
      assert.ok(proud > .5 && proud < 18, `${name}: ${proud.toFixed(1)} mm off the panel at ${a.toFixed(2)}, ${b.toFixed(2)}`);
    }
    // The vortex turns the same way at both ends: neither is a mirror image. glTF's v runs down.
    assert.ok(at(emblem, .6, 0).uv.x - at(emblem, -.6, 0).uv.x > .5, `${name}: mirrored`);
    assert.ok(at(emblem, 0, -.6).uv.y - at(emblem, 0, .6).uv.y > .5, `${name}: upside down`);
  }
  const before = emblem.material.color.getHex();
  for (const paint of Object.values(PAINTS)) paintCarModel(car, paint);
  assert.equal(emblem.material.color.getHex(), before);
});

// Both flanks share one half of the atlas. A triangle over the centreline shows a folded, half-missing badge.
for (const [lod, url] of LODS) test(`${lod}: no body triangle spans the mirrored paint's centreline`, async () => {
  const corners = worldTriangles((await loadSolar(url)).getObjectByName('body'));
  let across = 0;
  for (let i = 0; i < corners.length; i += 9) {
    const x = [corners[i], corners[i + 3], corners[i + 6]];
    if (Math.min(...x) < -.002 && Math.max(...x) > .002) across++;
  }
  assert.equal(across, 0);
});

test('harness and door straps are black with yellow stitching', () => {
  const { rects } = JSON.parse(readFileSync(new URL('cabin-atlas.json', CAR), 'utf8'));
  const { width, pixels } = decodePngRgba(readFileSync(new URL('../assets-src/cars/solar-vortex-gt/cabin-atlas.png', import.meta.url)), { allowRgb: true });
  for (const name of ['webbing', 'strap']) {
    const [x0, y0, w, h] = rects[name];
    let black = 0, yellow = 0, red = 0;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const [r, g, b] = pixels.subarray((y * width + x) * 4);
      if (Math.max(r, g, b) < 48) black++;
      else if (r > 2.2 * Math.max(g, b)) red++;
      else if (g > .5 * r && b < .4 * r) yellow++;
    }
    assert.equal(red, 0, `${name}: red`);
    assert.ok(black > .6 * w * h && yellow > .04 * w * h, `${name}: black ${black}, yellow ${yellow} of ${w * h}`);
  }
});
