// Geometry probes for the Solar Vortex GT cockpit tests: packaged GLBs, ray sweeps, triangle crossings, outer hull.
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { Ray, Raycaster, Vector3 } from 'three';
import { MODEL_MANIFEST } from '../../src/model-manifest.ts';
import { parseGlb } from '../../scripts/assets/check-glb.mjs';
import { isDoorHardware } from '../../src/door-hardware.ts';

export const SOLAR = MODEL_MANIFEST['solar-vortex-gt'];
export const LODS = [['high', SOLAR.url], ['low', SOLAR.lods[0].url]];
const ATLAS = JSON.parse(readFileSync(new URL('../../assets-src/cars/solar-vortex-gt/cabin-atlas.json', import.meta.url), 'utf8'));

export const glbBytes = url => readFile(new URL('../../public/' + url, import.meta.url));
export async function loadSolar(url, bytes) {
  const { scene } = await parseGlb(bytes ?? await glbBytes(url));
  scene.updateMatrixWorld(true);
  return scene;
}

/** Atlas region under a ray hit, or '' outside every region. */
export function region(hit) {
  if (!hit?.uv) return '';
  const x = hit.uv.x * ATLAS.size, y = hit.uv.y * ATLAS.size;
  for (const [name, [x0, y0, w, h]] of Object.entries(ATLAS.rects)) if (x >= x0 && x <= x0 + w && y >= y0 && y <= y0 + h) return name;
  return '';
}

const caster = new Raycaster();
/** First hit on `meshes` within `far`, or null. */
export function cast(meshes, origin, dir, far = 10) {
  caster.set(new Vector3(...origin), new Vector3(...dir).normalize());
  caster.far = far;
  return caster.intersectObjects([meshes].flat(), false)[0] ?? null;
}

/** Rays from `origin + k * step` (k = -n..n) along `dir`: one first hit (or null) per sample. */
export function sweep(meshes, origin, dir, axis, half, far, step = .001) {
  const out = [], n = Math.round(half / step);
  for (let k = -n; k <= n; k++) out.push(cast(meshes, origin.map((v, i) => v + axis[i] * k * step), dir, far));
  return out;
}

/** Lengths of the consecutive runs where `test(sample)` holds. */
export function runs(samples, test) {
  const out = [];
  let n = 0;
  for (const sample of samples) {
    if (test(sample)) n++;
    else if (n) { out.push(n); n = 0; }
  }
  if (n) out.push(n);
  return out;
}

/** World-space triangle corners (9 numbers each) of every mesh under `roots`. */
export function worldTriangles(roots) {
  const out = [], p = new Vector3();
  for (const root of [roots].flat()) {
    root.updateWorldMatrix(true, true);
    root.traverse(mesh => {
      if (!mesh.isMesh) return;
      const pos = mesh.geometry.attributes.position, index = mesh.geometry.index;
      const n = index ? index.count : pos.count;
      for (let i = 0; i < n; i++) {
        p.fromBufferAttribute(pos, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
        out.push(p.x, p.y, p.z);
      }
    });
  }
  return out;
}

const ray = new Ray(), hit = new Vector3();
const corner = (t, i, k) => new Vector3(t[i + k * 3], t[i + k * 3 + 1], t[i + k * 3 + 2]);
function pierces(a, b, c, d, e) {
  const length = a.distanceTo(b);
  if (length < 1e-9) return null;
  ray.origin.copy(a);
  ray.direction.copy(b).sub(a).divideScalar(length);
  const at = ray.intersectTriangle(c, d, e, false, hit);
  return at && a.distanceTo(at) <= length ? at.clone() : null;
}

/** Points where a `moving` triangle's edge passes through a `fixed` triangle, or the reverse (first `limit`). */
export function crossings(moving, fixed, limit = 3, cell = .08) {
  const grid = new Map(), key = (x, y, z) => `${x},${y},${z}`, box = (t, i) => {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let k = 0; k < 9; k++) { lo[k % 3] = Math.min(lo[k % 3], t[i + k]); hi[k % 3] = Math.max(hi[k % 3], t[i + k]); }
    return [lo, hi];
  };
  const cells = ([lo, hi], visit) => {
    for (let x = Math.floor(lo[0] / cell); x <= Math.floor(hi[0] / cell); x++)
      for (let y = Math.floor(lo[1] / cell); y <= Math.floor(hi[1] / cell); y++)
        for (let z = Math.floor(lo[2] / cell); z <= Math.floor(hi[2] / cell); z++) visit(key(x, y, z));
  };
  const boxes = [];
  for (let i = 0; i < fixed.length; i += 9) {
    boxes.push(box(fixed, i));
    cells(boxes.at(-1), k => { if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
  }
  const found = [];
  for (let i = 0; i < moving.length && found.length < limit; i += 9) {
    const mine = box(moving, i), near = new Set();
    cells(mine, k => grid.get(k)?.forEach(j => near.add(j)));
    const m = [0, 1, 2].map(k => corner(moving, i, k));
    for (const j of near) {
      const [lo, hi] = boxes[j / 9];
      if ([0, 1, 2].some(a => mine[0][a] > hi[a] || mine[1][a] < lo[a])) continue;
      const f = [0, 1, 2].map(k => corner(fixed, j, k));
      const at = [0, 1, 2].map(k => pierces(m[k], m[(k + 1) % 3], f[0], f[1], f[2]) ?? pierces(f[k], f[(k + 1) % 3], m[0], m[1], m[2])).find(Boolean);
      if (at) { found.push(at.toArray().map(v => +v.toFixed(3))); break; }
    }
  }
  return found;
}

const STEP = .02, VIEWS = { side: [1, 2], front: [1, 0], top: [0, 2] };
/** Outer hull of the drawn closed car: per 2 cm row of each view, the least and greatest extent (mm). */
export function hull(scene) {
  const rows = Object.fromEntries(Object.keys(VIEWS).map(view => [view, new Map()]));
  const hidden = node => { for (let n = node; n; n = n.parent) if (isDoorHardware(n.name) || !n.visible) return true; return false; };
  const visible = [];
  scene.traverse(mesh => { if (mesh.isMesh && !hidden(mesh)) visible.push(mesh); });
  const t = worldTriangles(visible.map(mesh => ({ updateWorldMatrix() {}, traverse: visit => visit(mesh) })));
  for (let i = 0; i < t.length; i += 9) {
    for (const [view, [rowAxis, spanAxis]] of Object.entries(VIEWS)) {
      const p = [0, 1, 2].map(k => [t[i + k * 3 + rowAxis], t[i + k * 3 + spanAxis]]);
      const first = Math.floor(Math.min(...p.map(q => q[0])) / STEP), last = Math.floor(Math.max(...p.map(q => q[0])) / STEP);
      for (let row = first; row <= last; row++) {
        const lo = row * STEP, hi = lo + STEP, spans = p.filter(q => q[0] >= lo && q[0] <= hi).map(q => q[1]);
        for (let k = 0; k < 3; k++) {
          const a = p[k], b = p[(k + 1) % 3];
          for (const edge of [lo, hi]) if ((a[0] - edge) * (b[0] - edge) < 0) spans.push(a[1] + (b[1] - a[1]) * (edge - a[0]) / (b[0] - a[0]));
        }
        if (!spans.length) continue;
        const now = rows[view].get(row) ?? [Infinity, -Infinity];
        rows[view].set(row, [Math.min(now[0], ...spans), Math.max(now[1], ...spans)]);
      }
    }
  }
  return Object.fromEntries(Object.entries(rows).map(([view, map]) =>
    [view, [...map].sort((a, b) => a[0] - b[0]).map(([row, [lo, hi]]) => [row, Math.round(lo * 1000), Math.round(hi * 1000)])]));
}

// node tests/helpers/solar-cockpit.js <high.glb> <low.glb> > tests/fixtures/solar-hull.json
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/').split('/').slice(-3).join('/'))) {
  const out = {};
  for (const [i, file] of process.argv.slice(2).entries()) out[LODS[i][0]] = hull(await loadSolar('', readFileSync(file)));
  process.stdout.write(JSON.stringify(out) + '\n');
}
