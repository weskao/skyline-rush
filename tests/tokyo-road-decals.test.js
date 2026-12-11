// Tokyo Afterdark road-furniture decal atlas (assets-src/tokyo-road-decals/bake.py): four Blender-modelled pieces baked
// into one 1024 px atlas of 2 x 2 cells. Files match atlas.json, stay in budget, script and master are pinned by hash,
// and every piece sits inside its quadrant with the margin and the metres aspect the runtime quads rely on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { KTX2_MAGIC, ktx2 } from './helpers/ktx2.js';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root));
const sha256 = buffer => createHash('sha256').update(buffer).digest('hex');
const atlas = JSON.parse(read('assets-src/tokyo-road-decals/atlas.json'));
const CELL = atlas.resolution / 2, MARGIN = 16;
const QUADRANT = { manhole: [0, 1], grate: [1, 1], joint: [0, 0], patch: [1, 0] };   // [column, row from v = 0]

test('tokyo-road-decals: files exist with atlas.json bytes and sha256; UASTC + zstd, full mips at 1024', () => {
  assert.deepEqual(Object.keys(atlas.files).sort(), ['decals_basecolor_1k.ktx2', 'decals_normal_1k.ktx2']);
  for (const [file, meta] of Object.entries(atlas.files)) {
    const buffer = read(`public/materials/tokyo-road-decals/${file}`);
    assert.equal(buffer.length, meta.bytes, `${file} bytes`);
    assert.equal(sha256(buffer), meta.sha256, `${file} sha256`);
    const h = ktx2(buffer);
    assert.ok(h.magic.equals(KTX2_MAGIC));
    assert.equal(h.vkFormat, 0, 'UASTC');
    assert.equal(h.supercompression, 2, 'zstd');
    assert.deepEqual([h.width, h.height], [1024, 1024]);
    assert.equal(h.levels, 11, 'full mip chain');
    assert.equal(h.transfer, file.includes('basecolor') ? 'srgb' : 'linear');
  }
});

test('tokyo-road-decals: total download is at most 900,000 bytes', () => {
  const total = Object.values(atlas.files).reduce((sum, f) => sum + f.bytes, 0);
  assert.ok(total <= 900000, `${total} bytes`);
});

test('tokyo-road-decals: script and master match the hashes bake.py recorded', () => {
  assert.equal(sha256(read('assets-src/tokyo-road-decals/bake.py')), atlas.scriptSha256, 'bake.py drifted: rerun it');
  assert.equal(sha256(read('assets-src/tokyo-road-decals/tokyo-road-decals.blend')), atlas.masterSha256, 'master drifted: rerun bake.py');
});

test('tokyo-road-decals: every piece sits in its quadrant with a 16 px margin and its metres aspect', () => {
  assert.deepEqual(Object.keys(atlas.cells).sort(), Object.keys(QUADRANT).sort());
  for (const [name, [col, row]] of Object.entries(QUADRANT)) {
    const { uv, metres } = atlas.cells[name];
    const [x0, y0, x1, y1] = uv.map(v => v * atlas.resolution);
    const eps = 0.6;   // uv is rounded to 6 decimals
    assert.ok(x0 >= col * CELL + MARGIN - eps && x1 <= (col + 1) * CELL - MARGIN + eps, `${name}: u margin`);
    assert.ok(y0 >= row * CELL + MARGIN - eps && y1 <= (row + 1) * CELL - MARGIN + eps, `${name}: v margin`);
    const px = (x1 - x0) / (y1 - y0), m = metres[0] / metres[1];
    assert.ok(Math.abs(px / m - 1) <= 0.03, `${name}: uv aspect ${px.toFixed(3)} vs metres ${m.toFixed(3)}`);
  }
});

test('tokyo-road-decals: committed files carry no personal path', () => {
  for (const f of ['atlas.json', 'README.md', 'bake.py']) assert.ok(!/\/Users\/|\/home\//.test(read(`assets-src/tokyo-road-decals/${f}`).toString()), f);
});
