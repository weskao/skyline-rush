// Neon Downtown's street-line buildings are not plain boxes (owner, 2026-12-11: 「避免或減少出現整個建築只有方方正正的情況」,
// reference frames docs/designs/3d-pipeline/track-profiles/neon-downtown/03, 06, 08). Measured on the shipped GLB's LOD 0
// in module space (three axes: y up, street face toward +z): a setback (a second roof volume above the podium), a
// parapet round the main roof, ledges or balconies proud of the upper street face at several heights, and a
// storefront canopy along most of the podium. The detail is modelled into the kit meshes, so no draw is added.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';
import { parseGlb } from '../scripts/assets/check-glb.mjs';

const file = new URL(`../public/${MODEL_MANIFEST['neon-city'].url}`, import.meta.url);
const gltf = existsSync(file) ? await parseGlb(readFileSync(file)) : null;
gltf?.scene.updateMatrixWorld(true);
/** The generic street-line buildings (neon-scenery-plan.ts FRONT, the market shops aside: they carry tile roofs). */
const BUILDINGS = ['tower_glass_a', 'tower_glass_b', 'block_retail_a', 'block_office_b'];

/** World-space triangles of one mesh: corners, unit normal, area. */
function triangles(name) {
  const mesh = gltf.scene.getObjectByName(name), { geometry } = mesh, position = geometry.attributes.position, index = geometry.index;
  const corner = i => new Vector3().fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
  const uv = i => { const j = index ? index.getX(i) : i; return [geometry.attributes.uv.getX(j), geometry.attributes.uv.getY(j)]; };
  const out = [], count = index ? index.count : position.count;
  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)], cross = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a));
    const area = cross.length() / 2;
    if (area > 1e-6) out.push({ a, b, c, normal: cross.normalize(), area, uv: [uv(i), uv(i + 1), uv(i + 2)] });
  }
  return out;
}
const round = (v, step) => Math.round(v / step) * step;
const sumBy = (list, key, weight) => list.reduce((map, t) => map.set(key(t), (map.get(key(t)) ?? 0) + weight(t)), new Map());
const span = (list, axis) => [Math.min(...list.flatMap(t => [t.a[axis], t.b[axis], t.c[axis]])), Math.max(...list.flatMap(t => [t.a[axis], t.b[axis], t.c[axis]]))];

/** What a building shows: its roof levels above the podium, the main roof, the upper street face, ledges, parapet, canopy. */
function measure(name) {
  const tris = triangles(`${name}_lod0`), [x0, x1] = span(tris, 'x'), width = x1 - x0;
  const up = tris.filter(t => t.normal.y > .95), y = t => (t.a.y + t.b.y + t.c.y) / 3;
  // Roof volumes: up-facing levels above the 4.5 m podium with at least 25 m2 (a roof unit's top is smaller).
  const levels = [...sumBy(up.filter(t => y(t) > 5.5), t => round(y(t), .25), t => t.area)].filter(([, area]) => area >= 25).map(([h]) => h).sort((a, b) => a - b);
  const roof = [...sumBy(up.filter(t => y(t) > 5.5), t => round(y(t), .25), t => t.area)].sort((a, b) => b[1] - a[1])[0][0];
  // The upper street face: the +z plane carrying the most wall area between the podium and the main roof.
  const front = tris.filter(t => t.normal.z > .95 && y(t) > 6 && y(t) < roof - .5);
  const face = [...sumBy(front, t => round(t.a.z, .05), t => t.area)].sort((a, b) => b[1] - a[1])[0][0];
  // Ledges, cornices and balcony slabs: up-facing strips at least 0.4 m proud of that face, at distinct heights.
  const ledges = new Set(up.filter(t => y(t) > 6 && y(t) < roof + .1 && Math.max(t.a.z, t.b.z, t.c.z) >= face + .4).map(t => round(y(t), .5)));
  // Parapet: the inner face of a wall standing from the main roof up at least 0.8 m, within 0.8 m of the roof's
  // outline (seen from above: the kit material is single-sided). Its run along the outline (each quad is two triangles
  // of the full width), against the perimeter of the roof's bounds; a rounded plan reaches about 0.9 of it.
  const roofTris = up.filter(t => Math.abs(y(t) - roof) < .15), [rx0, rx1] = span(roofTris, 'x'), [rz0, rz1] = span(roofTris, 'z');
  const centre = t => [(t.a.x + t.b.x + t.c.x) / 3, (t.a.z + t.b.z + t.c.z) / 3];
  const edge = t => { const [cx, cz] = centre(t); return Math.min(cx - rx0, rx1 - cx, cz - rz0, rz1 - cz) < .8; };
  const inward = t => { const [cx, cz] = centre(t); return t.normal.x * (cx - (rx0 + rx1) / 2) + t.normal.z * (cz - (rz0 + rz1) / 2) < 0; };
  const walls = tris.filter(t => Math.abs(t.normal.y) < .1 && edge(t) && inward(t) && Math.min(t.a.y, t.b.y, t.c.y) >= roof - .3 && Math.max(t.a.y, t.b.y, t.c.y) >= roof + .8);
  const run = walls.reduce((sum, t) => { const [p0, p1] = span([t], 'x'), [q0, q1] = span([t], 'z'); return sum + Math.hypot(p1 - p0, q1 - q0) / 2; }, 0);
  const parapet = run / (2 * (rx1 - rx0 + rz1 - rz0));
  // Storefront canopy: horizontal faces 2.8 to 4.8 m up, from the podium face out at least 1.2 m, across the front.
  const podium = [...sumBy(tris.filter(t => t.normal.z > .95 && y(t) < 4.5), t => round(t.a.z, .05), t => t.area)].sort((a, b) => b[1] - a[1])[0][0];
  const canopy = tris.filter(t => Math.abs(t.normal.y) > .95 && y(t) > 2.8 && y(t) < 4.8 && Math.min(t.a.z, t.b.z, t.c.z) >= podium - .3 && Math.max(t.a.z, t.b.z, t.c.z) >= podium + 1.2 - 1e-3);
  const covered = canopy.length ? (() => { const [c0, c1] = span(canopy, 'x'); return (c1 - c0) / width; })() : 0;
  return { levels, roof, face, ledges: ledges.size, parapet, canopy: covered };
}

test('neon roadside: every street-line building steps back above the podium (more than one box volume)', { skip: !gltf }, () => {
  for (const name of BUILDINGS) {
    const { levels } = measure(name);
    assert.ok(levels.length >= 2, `${name}: roof levels above the podium ${JSON.stringify(levels)}: one box`);
  }
});

test('neon roadside: every street-line building has a parapet or crown round its main roof', { skip: !gltf }, () => {
  for (const name of BUILDINGS) {
    const { parapet, roof } = measure(name);
    assert.ok(parapet >= .6, `${name}: parapet at ${roof} m covers ${(parapet * 100).toFixed(0)}% of the roof outline`);
  }
});

test('neon roadside: ledges, cornices or balconies stand proud of the upper street face at three or more heights', { skip: !gltf }, () => {
  for (const name of BUILDINGS) {
    const { ledges, face } = measure(name);
    assert.ok(ledges >= 3, `${name}: ${ledges} ledge heights proud of the face at z ${face}`);
  }
});

test('neon roadside: a storefront canopy runs along most of the podium', { skip: !gltf }, () => {
  for (const name of BUILDINGS) {
    const { canopy } = measure(name);
    assert.ok(canopy >= .5, `${name}: canopy spans ${(canopy * 100).toFixed(0)}% of the frontage`);
  }
});


// The glass towers' sun ledges read in the game (owner, 2026-12-11): their street faces are the street lamp's warm
// swatch, a lit floor line, not steel on dark glass (a metal mirrors the night sky: light steel changed 29 pixels of a
// tower view). No cell is added: the atlas is 98.2% full.
test('neon roadside: the glass towers\' sun ledges face the street as warm lit floor lines', { skip: !gltf }, () => {
  const bounds = list => { const u = list.flatMap(t => t.uv.map(([x]) => x)), v = list.flatMap(t => t.uv.map(([, y]) => y)); return [Math.min(...u), Math.min(...v), Math.max(...u), Math.max(...v)]; };
  // The street lamp head's underside wears lamp_warm (props.py street_lamp).
  const lamp = triangles('street_lamp_lod0').filter(t => t.normal.y < -.95 && Math.min(t.a.y, t.b.y, t.c.y) > 8.9);
  assert.ok(lamp.length >= 2, `street lamp head: ${lamp.length} triangles`);
  const [lu, lv] = lamp[0].uv[0], pad = .002;
  for (const name of ['tower_glass_a', 'tower_glass_b']) {
    const { face } = measure(name);
    const fronts = triangles(`${name}_lod0`).filter(t => t.normal.z > .95 && Math.min(t.a.y, t.b.y, t.c.y) > 6 && Math.abs(Math.max(t.a.y, t.b.y, t.c.y) - Math.min(t.a.y, t.b.y, t.c.y) - .3) < .02 && Math.min(t.a.z, t.b.z, t.c.z) >= face + .4);
    assert.ok(fronts.length >= 6, `${name}: ${fronts.length} sun-ledge street faces`);
    const [a0, b0, a1, b1] = bounds(fronts), box = [a0, b0, a1, b1].map(x => x.toFixed(4));
    // Fitted faces span their whole cell: one 32 px swatch, and the lamp's texel inside it.
    assert.ok(a1 - a0 < .02 && b1 - b0 < .02, `${name}: ledge faces span uv ${box}, more than one swatch cell`);
    assert.ok(lu >= a0 - pad && lu <= a1 + pad && lv >= b0 - pad && lv <= b1 + pad, `${name}: ledge faces sample uv ${box}, not the lamp_warm swatch at ${lu.toFixed(4)}, ${lv.toFixed(4)}`);
  }
});
