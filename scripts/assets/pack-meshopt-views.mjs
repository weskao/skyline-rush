// Combine compatible compressed vertex views without changing their decoded bytes.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { glbJson } from './check-glb.mjs';

const EXT = 'EXT_meshopt_compression';
const align = size => Math.ceil(size / 4) * 4;

export async function packMeshoptViews(glb) {
  const json = glbJson(glb);
  assert.ok(json.extensionsRequired.includes(EXT) && json.buffers[1]?.extensions?.[EXT]?.fallback);
  assert.ok(json.buffers.length === 2 && !json.images?.length && !json.accessors.some(a => a.sparse));
  const bin = glb.subarray(28 + glb.readUInt32LE(12));
  const require = createRequire(import.meta.resolve('@gltf-transform/cli'));
  const { MeshoptDecoder, MeshoptEncoder } = require('meshoptimizer');
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);

  const groups = new Map();
  const locations = json.bufferViews.map((view, i) => {
    const compression = view.extensions?.[EXT];
    assert.ok(view.buffer === 1 && compression?.buffer === 0 && compression.count * compression.byteStride === view.byteLength);
    const { mode, filter, byteStride, byteOffset = 0, byteLength, count } = compression;
    const key = mode === 'ATTRIBUTES' ? [mode, filter, byteStride, view.target].join('/') : i;
    if (!groups.has(key)) groups.set(key, { view, compression, index: groups.size, length: 0, chunks: [] });
    const group = groups.get(key);
    const data = bin.subarray(byteOffset, byteOffset + byteLength);
    const offset = group.length;
    group.length += view.byteLength;
    if (mode === 'ATTRIBUTES') {
      const decoded = Buffer.alloc(view.byteLength);
      // Retain the unfiltered bytes and keep the original filter in the extension.
      MeshoptDecoder.decodeGltfBuffer(decoded, count, byteStride, data, mode);
      group.chunks.push(decoded);
    } else group.chunks.push(data);
    return { index: group.index, offset };
  });
  for (const accessor of json.accessors) {
    const location = locations[accessor.bufferView];
    accessor.bufferView = location.index;
    accessor.byteOffset = (accessor.byteOffset ?? 0) + location.offset;
    if (!accessor.byteOffset) delete accessor.byteOffset;
    if (accessor.normalized === false) delete accessor.normalized;
  }

  const chunks = [];
  let encodedOffset = 0, decodedOffset = 0;
  json.bufferViews = [...groups.values()].map(({ view, compression, length, chunks: data }) => {
    const { mode, byteStride } = compression, count = length / byteStride;
    const encoded = mode === 'ATTRIBUTES'
      ? MeshoptEncoder.encodeGltfBuffer(Buffer.concat(data), count, byteStride, mode)
      : data[0];
    chunks.push(encoded, Buffer.alloc(align(encoded.length) - encoded.length));
    const next = {
      ...view, byteOffset: decodedOffset, byteLength: length,
      extensions: { [EXT]: { ...compression, byteOffset: encodedOffset, byteLength: encoded.length, count } },
    };
    encodedOffset += align(encoded.length);
    decodedOffset += align(length);
    return next;
  });
  json.buffers[0].byteLength = encodedOffset;
  json.buffers[1].byteLength = decodedOffset;
  const string = JSON.stringify(json);
  const metadata = Buffer.from(string.padEnd(string.length + align(Buffer.byteLength(string)) - Buffer.byteLength(string), ' '));
  const header = Buffer.from(glb.subarray(0, 20)), binHeader = Buffer.alloc(8);
  header.writeUInt32LE(28 + metadata.length + encodedOffset, 8);
  header.writeUInt32LE(metadata.length, 12);
  binHeader.writeUInt32LE(encodedOffset);
  binHeader.write('BIN\0', 4);
  return Buffer.concat([header, metadata, binHeader, ...chunks]);
}
