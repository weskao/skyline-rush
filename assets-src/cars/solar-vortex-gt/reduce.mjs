// Weld the scan's UV seams before reduction. build.py projects the original livery onto a fresh atlas.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const pipeline = createRequire(createRequire(import.meta.url).resolve('@gltf-transform/cli'));
const { MeshoptSimplifier } = await import(pipeline.resolve('meshoptimizer'));
await MeshoptSimplifier.ready;
const dir = process.argv[2];
const positions = new Float32Array(readFileSync(join(dir, 'positions')).buffer);
const faces = new Uint32Array(readFileSync(join(dir, 'faces')).buffer);
const [indices, error] = MeshoptSimplifier.simplify(faces, positions, 3, 34_000 * 3, .003, ['Prune', 'Permissive']);
if (error > .003 || indices.length > 35_000 * 3) throw Error('Scan reduction out of budget');
writeFileSync(join(dir, 'reduced'), indices);
