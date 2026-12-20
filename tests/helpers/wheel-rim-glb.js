// Geometry-only fixture parsing: the body KTX2 textures are unrelated to wheel binding.
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// [roughness, metalness] must match both the exported GLB and the shared Garage material.
export const finishProfiles = new Map([
  ['arc-3', [.28, .80]], ['fork-6', [.33, .78]], ['bridge-5', [.30, .78]],
  ['lattice', [.31, .76]], ['slot-8', [.39, .67]],
]);

export async function readWheelGlb(file) {
  const input = await readFile(file);
  const jsonEnd = 20 + input.readUInt32LE(12);
  const json = JSON.parse(input.toString('utf8', 20, jsonEnd));
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  if (!json.textures) return loader.parseAsync(input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength), '');
  for (const material of json.materials) {
    for (const target of [material, material.pbrMetallicRoughness ?? {}])
      for (const key of Object.keys(target)) if (key.endsWith('Texture')) delete target[key];
    delete material.extensions;
  }
  json.extensionsRequired = (json.extensionsRequired ?? []).filter(x => x !== 'KHR_texture_basisu');
  delete json.images;
  delete json.textures;
  delete json.samplers;
  let text = JSON.stringify(json);
  text = text.padEnd(text.length + (4 - text.length % 4) % 4);
  while (Buffer.byteLength(text) % 4) text += ' ';
  const patch = Buffer.concat([input.subarray(0, 20), Buffer.from(text), input.subarray(jsonEnd)]);
  patch.writeUInt32LE(patch.length, 8);
  patch.writeUInt32LE(Buffer.byteLength(text), 12);
  return loader.parseAsync(patch.buffer.slice(patch.byteOffset, patch.byteOffset + patch.byteLength), '');
}
