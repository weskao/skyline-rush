// Measures the Tokyo kit's plan footprints in height bands from the shipped GLB, as `src/tokyo-footprints.ts` stores
// them. `node scripts/assets/tokyo-footprints.mjs` prints the table; tests/tokyo-clearance.test.js checks it.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Vector3 } from 'three';
import { parseGlb } from './check-glb.mjs';
import { TOKYO_MEDIUM_PIECES, TOKYO_MODEL, TOKYO_PIECES } from '../../src/model-manifest-tokyo.ts';
import { TOKYO_BANDS } from '../../src/tokyo-footprints.ts';

// The tower stands on its own plaza and the train cars ride the rail span: neither is laid out by footprint.
const SKIP = new Set(['tower', 'tower_far', 'commuter_car']);
const STREET = ['street_vending', 'street_lamp']; // roadside pieces drawn in place of a streamed prop

export async function loadTokyoKit() {
  const kit = (await parseGlb(readFileSync(new URL(`../../public/${TOKYO_MODEL.url}`, import.meta.url)))).scene;
  kit.updateMatrixWorld(true);
  return kit;
}

/** Per band [minX, minZ, maxX, maxZ] of every triangle reaching into it, or null; rounded outward to 1 cm. */
export function measureTokyoFootprints(kit) {
  const table = {};
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (const piece of [...TOKYO_PIECES.filter(name => !SKIP.has(name)), ...STREET]) {
    const boxes = TOKYO_BANDS.map(() => [Infinity, Infinity, -Infinity, -Infinity]);
    for (const name of [piece, TOKYO_MEDIUM_PIECES[piece]].filter(Boolean)) {
      kit.getObjectByName(name).traverse(mesh => {
        if (!mesh.isMesh) return;
        const position = mesh.geometry.attributes.position, index = mesh.geometry.index;
        const vertex = (target, i) => target.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
        for (let i = 0; i < (index ? index.count : position.count); i += 3) {
          vertex(a, i); vertex(b, i + 1); vertex(c, i + 2);
          const low = Math.min(a.y, b.y, c.y), high = Math.max(a.y, b.y, c.y);
          for (const [band, [from, to]] of TOKYO_BANDS.entries()) {
            if (high <= from || low >= to) continue;
            const box = boxes[band];
            box[0] = Math.min(box[0], a.x, b.x, c.x); box[1] = Math.min(box[1], a.z, b.z, c.z);
            box[2] = Math.max(box[2], a.x, b.x, c.x); box[3] = Math.max(box[3], a.z, b.z, c.z);
          }
        }
      });
    }
    table[piece] = boxes.map(box => box[0] === Infinity ? null
      : [Math.floor(box[0] * 100) / 100, Math.floor(box[1] * 100) / 100, Math.ceil(box[2] * 100) / 100, Math.ceil(box[3] * 100) / 100]);
  }
  return table;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const table = measureTokyoFootprints(await loadTokyoKit());
  for (const [piece, boxes] of Object.entries(table)) console.log(`  ${piece}: ${JSON.stringify(boxes).replaceAll(',', ', ')},`);
}
