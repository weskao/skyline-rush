// Tokyo Afterdark concrete: the Blender-baked formwork-concrete set (assets-src/tokyo-concrete/bake.py) for the tunnel
// lining and rail deck. Same maps, packing, colour spaces and KTX2 settings as neon-concrete; packed.b is a damp-streak
// mask and the tile is 2 x 2 panels of 2 m, so it repeats on the joints. Every file exists, matches its hash/bytes, is
// UASTC + zstd with a full mip chain, and each texture stays inside the Neon road's per-texture share of its budget.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { MATERIAL_MANIFEST, TIERS } from '../src/material-manifest.ts';
import { KTX2_MAGIC as MAGIC, ktx2 } from './helpers/ktx2.js';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root));
const sha256 = buffer => createHash('sha256').update(buffer).digest('hex');

const concrete = MATERIAL_MANIFEST['tokyo-concrete'], road = MATERIAL_MANIFEST['neon-asphalt'];
const key = f => `${f.map}@${f.resolution}`;
const whole = (metres, step) => Math.abs(metres / step - Math.round(metres / step)) < 1e-9;

test('tokyo-concrete: same maps, packing and colour spaces as the Neon road; tile is whole 2 m panels', () => {
  assert.ok(concrete, 'MATERIAL_MANIFEST has a tokyo-concrete entry');
  assert.equal(concrete.id, 'tokyo-concrete');
  assert.deepEqual(concrete.packing, { r: 'ambient occlusion', g: 'dry roughness', b: 'damp streak mask' });
  const shape = files => files.map(f => [key(f), f.colorSpace]).sort();
  assert.deepEqual(shape(concrete.files), shape(road.files));
  for (const f of concrete.files) assert.match(f.url, /^materials\/tokyo-concrete\/concrete_(basecolor|normal|packed)_(1k|2k)\.ktx2$/);
  for (const resolution of new Set(Object.values(TIERS))) {
    assert.deepEqual(concrete.files.filter(f => f.resolution === resolution).map(f => f.map).sort(), ['baseColor', 'normal', 'packed']);
  }
  assert.equal(concrete.tileMetres, 4);
  assert.ok(whole(concrete.tileMetres, 2), 'tile edge falls on panel joints (2 m panels)');
});

test('tokyo-concrete: licence names a CC0 Poly Haven scan with creator; master, script and inputs pinned by hash', () => {
  assert.equal(concrete.license.id, 'CC0-1.0');
  assert.ok(concrete.license.creator.length > 0);
  assert.match(concrete.license.sourceUrl, /^https:\/\/polyhaven\.com\/a\/[a-z0-9_]+$/);
  for (const k of ['master', 'script']) {
    assert.equal(sha256(read(concrete.source[k])), concrete.source[`${k}Sha256`], `${k} drifted: rerun bake.py and update the manifest`);
  }
  assert.equal(Object.keys(concrete.source.inputSha256).length, 4);
  const readme = read('assets-src/tokyo-concrete/README.md').toString();
  assert.ok(readme.includes(concrete.license.sourceUrl) && readme.includes(concrete.license.creator), 'README cites the source');
  for (const [file, hash] of Object.entries(concrete.source.inputSha256)) {
    assert.match(hash, /^[0-9a-f]{64}$/);
    assert.ok(readme.includes(`\`${file}\` | \`${hash}\``), `README records the sha256 of ${file}`);
  }
  assert.ok([...concrete.files.map(f => f.url), concrete.source.master, concrete.source.script].every(p => !/\/Users\/|\/home\/|^\//.test(p)));
});

for (const file of concrete?.files ?? []) {
  test(`tokyo-concrete ${file.map} ${file.resolution}: file, hash, bytes, KTX2 header and colour space`, () => {
    const buffer = read(`public/${file.url}`);
    assert.equal(buffer.length, file.bytes, 'bytes');
    assert.equal(sha256(buffer), file.sha256, 'sha256');
    const h = ktx2(buffer);
    assert.ok(h.magic.equals(MAGIC), 'KTX2 identifier');
    assert.equal(h.vkFormat, 0, 'UASTC (VK_FORMAT_UNDEFINED)');
    assert.equal(h.colorModel, 166, 'UASTC colour model');
    assert.equal(h.supercompression, 2, 'zstd supercompression');
    assert.deepEqual([h.width, h.height], [file.resolution, file.resolution]);
    assert.equal(h.levels, Math.log2(file.resolution) + 1, 'full mip chain');
    assert.equal(h.transfer, file.colorSpace, 'DFD transfer function matches the declared colour space');
    assert.equal(file.colorSpace, file.map === 'baseColor' ? 'srgb' : 'linear', 'only base colour is sRGB');
  });
}

test('tokyo-concrete: budgets equal the Neon road, and every texture fits its per-texture share', () => {
  assert.deepEqual(concrete.budgets, road.budgets);
  for (const resolution of new Set(Object.values(TIERS))) {
    const files = concrete.files.filter(f => f.resolution === resolution);
    const share = road.budgets.downloadBytes[resolution] / 3;
    for (const f of files) assert.ok(f.bytes <= share, `${basename(f.url)}: ${f.bytes} bytes > ${Math.floor(share)}`);
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    assert.ok(total <= road.budgets.downloadBytes[resolution], `${resolution}: ${total} bytes`);
  }
});
