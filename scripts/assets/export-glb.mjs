// Contract §3 step 2: node scripts/assets/export-glb.mjs <id> [--lod low] (BLENDER_BIN overrides the Blender path)
// Exports the manifest's Blender master to a raw GLB. --lod low selects LOD1 collections for a separate raw GLB.
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { blenderBin, lodArg, manifestEntry, rawGlbPath, requireFile, root, run } from './common.mjs';

const entry = await manifestEntry(process.argv[2]);
const blender = blenderBin();
requireFile(blender, 'Set BLENDER_BIN.');
const master = join(root, entry.source.master);
requireFile(master, `Build it first: "$BLENDER_BIN" --background --factory-startup --python ${entry.source.script}`);
const lod = lodArg(process.argv.slice(3));
const out = rawGlbPath(lod ? `${entry.id}-${lod}` : entry.id);
run(blender, ['--background', '--factory-startup', '--python', 'scripts/assets/export_glb.py', '--', master, out, ...(lod ? [lod] : [])]);
console.log(`raw GLB: ${statSync(out).size} bytes -> ${out}`);
