// The Solar Vortex GT wears its own raised fire vortex, and black straps with yellow stitching. The scan came with another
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

for (const [lod, url] of LODS) test(`${lod}: the nose and tail wear the raised fire vortex, and no paint recolours it`, async () => {
  const car = await loadSolar(url), body = car.getObjectByName('body'), emblem = car.getObjectByName('solar_emblem');
  assert.ok(emblem?.isMesh, 'one emblem mesh, one draw');
  assert.ok(emblem.material.map && emblem.material.emissiveMap, 'the flames keep their colour at night');
  assert.ok(emblem.material.normalMap, 'the flames stand proud of the disc');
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

// The artwork on its own: the checks above pass with any picture on the disc.
test('the emblem is three flames winding clockwise out of a white-hot heart', () => {
  const read = file => decodePngRgba(readFileSync(new URL(file, import.meta.url)), { allowRgb: true });
  const { width, pixels } = read('../assets-src/cars/solar-vortex-gt/emblem.png'), middle = (width - 1) / 2;
  let lit = 0, odd = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b] = pixels.subarray(i);
    if (Math.max(r, g, b) > 60) { lit++; if (r < g || g < b) odd++; }
  }
  assert.ok(odd < .01 * lit, `${odd} of ${lit} lit texels are no fire colour`);

  // One ring of the disc: its mean colour, and how strongly n arms repeat round it, with the first one's clockwise angle.
  const ring = r => {
    const mean = [0, 0, 0], arms = Array.from({ length: 13 }, () => [0, 0]);
    for (let i = 0; i < 360; i++) {
      const turn = i * Math.PI / 180, x = Math.round(middle * (1 + r * Math.sin(turn))), y = Math.round(middle * (1 - r * Math.cos(turn)));
      const texel = pixels.subarray((y * width + x) * 4);
      mean.forEach((_, c) => { mean[c] += texel[c] / 360; });
      arms.forEach((arm, n) => { arm[0] += (texel[0] + texel[1]) * Math.cos(n * turn); arm[1] += (texel[0] + texel[1]) * Math.sin(n * turn); });
    }
    const strength = arms.map(arm => Math.hypot(...arm)).slice(1);
    return { mean, count: 1 + strength.indexOf(Math.max(...strength)), angle: Math.atan2(arms[3][1], arms[3][0]) / 3 };
  };
  assert.ok(Math.min(...ring(0).mean) > 200, `heart ${ring(0).mean}`);
  let wound = 0, last;
  for (let step = 5; step <= 14; step++) { // radius .25 to .7, in steps short enough to follow one flame
    const { mean: [red, green], count, angle } = ring(step / 20), hue = green / red;
    assert.equal(count, 3, `arms at ${step / 20}`);
    if (last) {
      assert.ok(hue < last.hue + .02, `the fire cools outwards: green/red ${last.hue.toFixed(2)} to ${hue.toFixed(2)} at ${step / 20}`);
      const third = 2 * Math.PI / 3, turned = angle - last.angle;
      wound += turned - third * Math.round(turned / third);
    }
    last = { hue, angle };
  }
  assert.ok(ring(.25).mean[1] / ring(.25).mean[0] > .55 && last.hue < .35, 'yellow near the heart, red at the tips');
  assert.ok(wound > 1.4, `the flames wind ${wound.toFixed(2)} rad clockwise`);

  const relief = read('../assets-src/cars/solar-vortex-gt/emblem-normal.png').pixels;
  let tilted = 0;
  for (let i = 0; i < relief.length; i += 4) if (Math.hypot(relief[i] - 127.5, relief[i + 1] - 127.5) > 16) tilted++;
  assert.ok(tilted > .1 * relief.length / 4, `${tilted} texels of relief`);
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
