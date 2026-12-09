import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { optimizeAtlasGlb } from '../scripts/compress-track-atlas-glb.mjs';

const bytes = track => readFile(new URL(`../public/models/track-atlas-${track}/track-atlas-${track}.glb`,import.meta.url));
const json = data => {
  const b=Buffer.from(data);
  return JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
};

test('atlas optimizer can use a required lossless decoder, and is idempotent on an already packed kit', async () => {
  const alpine=await bytes('alpine');
  const optimized=await optimizeAtlasGlb(alpine);
  assert.ok(json(optimized.bytes).extensionsRequired.includes('EXT_meshopt_compression'));
  if (optimized.method!=='already-packed') {
    assert.ok(optimized.bytes.length<alpine.length*.8);
    assert.ok(gzipSync(optimized.bytes).length<gzipSync(alpine).length);
    assert.ok(optimized.exact);
  }
  const repeated=await optimizeAtlasGlb(optimized.bytes);
  assert.equal(repeated.method,'already-packed');
  assert.deepEqual(repeated.bytes,optimized.bytes);
});

test('a kit that gets larger under gzip keeps its original bytes and needs no additional decoder', async () => {
  const canyon=await bytes('canyon'), optimized=await optimizeAtlasGlb(canyon);
  assert.equal(optimized.method,'original');
  assert.deepEqual(optimized.bytes,canyon);
  assert.equal(json(optimized.bytes).extensionsRequired?.includes('EXT_meshopt_compression')??false,false);
});
