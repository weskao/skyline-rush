import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { TRACK_DETAIL_STATIONS } from '../src/track-detail-look.ts';

const hash = buffer => createHash('sha256').update(buffer).digest('hex');
const specs = {};
for (const track of Object.keys(TRACK_DETAIL_STATIONS)) {
  const id = 'track-atlas-' + track, src = 'assets-src/' + id;
  const url = `models/${id}/${id}.glb`;
  const binary = readFileSync('public/' + url);
  if (binary.toString('ascii', 0, 4) !== 'glTF' || binary.readUInt32LE(8) !== binary.length) throw Error(id + ' invalid GLB');
  const doc = JSON.parse(binary.toString('utf8', 20, 20 + binary.readUInt32LE(12)));
  const nodes = doc.scenes[doc.scene ?? 0].nodes.map(index => doc.nodes[index]);
  if (nodes.length !== 4 || nodes.some((node, i) => node.name !== 'station_' + i && !nodes.some(n => n.name === 'station_' + i)))
    throw Error(id + ' requires four named stations');
  let triangles = 0;
  for (const node of nodes) {
    const mesh = doc.meshes[node.mesh];
    if (!mesh?.primitives.length || mesh.primitives.length > 2) throw Error(id + ' expects one or two primitives');
    let station = 0;
    for (const p of mesh.primitives) {
      if (p.mode !== undefined && p.mode !== 4 || p.attributes.COLOR_0 === undefined || (doc.materials[p.material].alphaMode ?? 'OPAQUE') !== 'OPAQUE')
        throw Error(id + ' expects opaque vertex-colored triangles');
      const pos = doc.accessors[p.attributes.POSITION];
      if (pos.min[1] < -.05 || pos.max[1] < .2) throw Error(id + ' station floor isn\'t normalized');
      station += doc.accessors[p.indices ?? p.attributes.POSITION].count / 3;
    }
    if (station > 5400) throw Error(id + ' active station triangle limit exceeded');
    triangles += station;
  }
  if (binary.length > 850_000 || doc.images?.length) throw Error(id + ' exceeds byte or texture budget');
  const command = `blender --background --factory-startup --python ${src}/build.py`;
  const packed = (doc.extensionsRequired ?? []).includes('EXT_meshopt_compression');
  const commands = packed ? [command, `node scripts/compress-track-atlas-glb.mjs --write ${track}`] : [command];
  specs[id] = {
    id, url, source: {
      master: `${src}/${id}.blend`, script: `${src}/build.py`,
      masterSha256: hash(readFileSync(`${src}/${id}.blend`)), scriptSha256: hash(readFileSync(`${src}/build.py`)),
    },
    glb: { sha256: hash(binary), bytes: binary.length },
    license: { id: 'owned', creator: 'Skyline Rush project' },
    provenance: { blender: '4.3.2', exporter: '4.3.47', gltfTransform: '4.5.1', commands },
    nodes: Array.from({ length: 4 }, (_, i) => 'station_' + i),
    materials: doc.materials.map(mat => mat.name), lods: [], fallback: 'procedural-scenery',
    decoders: packed ? ['meshopt'] : [],
    budgets: { triangles, bytes: 850_000, textureMaxPx: 0 },
  };
}
const content = "// Generated from Blender/GLB exports by node scripts/write-track-atlas-manifest.mjs.\n" +
  "import type { ModelManifestEntry } from './model-manifest.ts';\n\n" +
  'export const TRACK_ATLAS_MODELS: Record<string, ModelManifestEntry> = {\n' +
  Object.entries(specs).map(([key, value]) => `  '${key}': ${JSON.stringify(value)},`).join('\n') + '\n};\n';
const path = 'src/model-manifest-track-atlas.ts';
if (process.argv.includes('--check')) {
  if (readFileSync(path, 'utf8') !== content) throw Error('Atlas manifest differs from Blender assets');
} else writeFileSync(path, content);
console.log(`${Object.keys(specs).length} texture-free atlas kits verified`);
