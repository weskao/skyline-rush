// Usage: node scripts/assets/generate-garage-car-proxies.mjs [repoRoot=.] [output=src/garage-shimmer-car-data.ts]
// Decode the existing low-detail GLBs with the installed gltf-transform CLI's own dependencies.
// No separate Blender or runtime npm package is required. The source asset SHA is recorded in the output.
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const root = resolve(process.argv[2] ?? '.');
const out = resolve(root, process.argv[3] ?? 'src/garage-shimmer-car-data.ts');
const repo = createRequire(resolve(root, 'package.json'));
const pipeline = createRequire(repo.resolve('@gltf-transform/cli'));
const resolvePipeline = (id) => import(pathToFileURL(pipeline.resolve(id)).href);
const [ { NodeIO }, { ALL_EXTENSIONS }, { MeshoptDecoder, MeshoptSimplifier }, T, { fitToRoadsterSize } ] = await Promise.all([
  resolvePipeline('@gltf-transform/core'),
  resolvePipeline('@gltf-transform/extensions'),
  resolvePipeline('meshoptimizer'),
  import(new URL('./three.module.js', pathToFileURL(repo.resolve('three'))).href),
  import(pathToFileURL(resolve(root, 'src/car-display-size.ts')).href),
]);
await Promise.all([MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const grid = 8192;
const assets = ['roadster2', 'crimson-gt', 'riftfin-t2', 'cyan-widebody-gt', 'solar-vortex-gt'];
const shape = /^(?:body(?:_trim)?|glass_canopy|glass_surround|roof|splitter|diffuser|rear_fascia|rear_corners|rocker_[lr]|wing_aerofoil|wing_endplates|wing_pylons|wing_swan_necks|wing_tip_[lr]_mesh|wing_blade|wing_cyan_gt_carbon|gt_fixed_aero_cyan_gt_(?:carbon|accent)|static_cyan_gt_(?:accent|carbon|paint|throat|lens)|wheel_.._(?:tire|wheel)|.._tire|mirror_[lr])$/;
const wheel = /(?:_tire|_wheel)$/;
const targetFor = (name, id) => id === 'cyan-widebody-gt' && name === 'body' ? 600 :
  id === 'cyan-widebody-gt' && /^(?:static_cyan_gt_|gt_fixed_aero_)/.test(name) ? 84 :
  name === 'body' ? 330 : wheel.test(name) ? 64 :
  /^(?:glass_canopy|roof|body_trim|static_cyan_gt_paint)$/.test(name) ? 84 : 40;

function simplifyPiece(rawPositions, rawIndices, target) {
  // Drop material boundaries, quantization duplicates and degenerates before simplification.
  const unique = new Map();
  const vertices = [];
  const mapped = new Uint32Array(rawPositions.length / 3);
  for (let i = 0; i < mapped.length; i++) {
    const coordinate = rawPositions.slice(i * 3, i * 3 + 3);
    const key = coordinate.map(value => Math.round(value * 65536)).join('/');
    if (!unique.has(key)) {
      unique.set(key, vertices.length / 3);
      vertices.push(...coordinate);
    }
    mapped[i] = unique.get(key);
  }
  const list = [];
  const seenFaces = new Set();
  for (let i = 0; i + 2 < rawIndices.length; i += 3) {
    const a = mapped[rawIndices[i]], b = mapped[rawIndices[i + 1]], c = mapped[rawIndices[i + 2]];
    if (a === b || a === c || b === c) continue;
    const key = [a, b, c].sort((x, y) => x - y).join('/');
    if (seenFaces.has(key)) continue;
    seenFaces.add(key);
    list.push(a, b, c);
  }
  const source = Uint32Array.from(list);
  const positions = Float32Array.from(vertices);
  let indices = source;
  if (source.length > target * 3) {
    [indices] = MeshoptSimplifier.simplify(source, positions, 3, target * 3, .060, ['Prune','Permissive']);
    if (indices.length > target * 3) {
      [indices] = MeshoptSimplifier.simplifySloppy(source, positions, 3, null, target * 3, .13);
    }
  }
  return { indices, positions };
}

function fitBounds(bounds) {
  // fitToRoadsterSize only depends on extents. Same procedural reference + production scaling function.
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute([...bounds.min, ...bounds.max], 3));
  const object = new T.Group().add(new T.Mesh(geometry, new T.MeshBasicMaterial()));
  fitToRoadsterSize(object);
  geometry.dispose();
  object.children[0].material.dispose();
  return object.scale;
}

const result = {};
let totalBytes = 0;
for (const id of assets) {
  const file = resolve(root, `public/models/cars/${id}/${id}-low.glb`);
  const original = await readFile(file);
  const document = await io.readBinary(original);
  const positions = [], indices = [], nodes = [];
  const bounds = new T.Box3();
  let originalTriangles = 0;
  const v = new T.Vector3();
  document.getRoot().getDefaultScene().traverse((node) => {
    if (!node.getMesh?.()) return;
    const name = node.getName();
    const matrix = new T.Matrix4().fromArray(node.getWorldMatrix());
    const raw = [], rawIndices = [];
    for (const primitive of node.getMesh().listPrimitives()) {
      const accessor = primitive.getAttribute('POSITION');
      const offset = raw.length / 3;
      const element = [];
      for (let i = 0; i < accessor.getCount(); i++) {
        v.fromArray(accessor.getElement(i, element)).applyMatrix4(matrix);
        bounds.expandByPoint(v);
        if (shape.test(name)) raw.push(v.x, v.y, v.z);
      }
      if (!shape.test(name)) continue;
      const source = primitive.getIndices()?.getArray();
      const count = source?.length ?? accessor.getCount();
      originalTriangles += count / 3;
      for (let i = 0; i < count; i++) rawIndices.push(offset + (source?.[i] ?? i));
    }
    if (!rawIndices.length) return;
    const piece = simplifyPiece(raw, rawIndices, targetFor(name, id));
    const map = new Map();
    for (const i of piece.indices) {
      if (!map.has(i)) {
        map.set(i, positions.length / 3);
        positions.push(...piece.positions.subarray(i * 3, i * 3 + 3));
      }
      indices.push(map.get(i));
    }
    nodes.push(name);
  });
  const fit = fitBounds(bounds);
  const factors = fit.toArray();
  if (positions.length / 3 > 1024) throw new Error(`${id}: too many vertices for 10-bit proxy indices`);
  const bytes = Buffer.alloc(positions.length * 2 + indices.length / 3 * 4);
  const fittedBounds = new T.Box3();
  for (let i = 0; i < positions.length; i += 3) {
    for (let c = 0; c < 3; c++) {
      const value = Math.round(positions[i + c] * factors[c] * grid);
      if (value < -32768 || value > 32767) throw new Error(`${id}: position outside Int16 range`);
      bytes.writeInt16LE(value, (i + c) * 2);
    }
    fittedBounds.expandByPoint(v.fromArray(positions, i).multiply(fit));
  }
  for (let i = 0; i < indices.length; i += 3) {
    const triangle = indices[i] | indices[i + 1] << 10 | indices[i + 2] << 20;
    bytes.writeUInt32LE(triangle, positions.length * 2 + i / 3 * 4);
  }
  totalBytes += bytes.byteLength;
  result[id] = {
    positions: positions.length / 3,
    indices: indices.length,
    source: createHash('sha256').update(original).digest('hex'),
    bytes: bytes.toString('base64'),
  };
  console.log(id, `${indices.length / 3} triangles (from ${originalTriangles}); ${bytes.byteLength} bytes`,
    nodes.length, 'parts', 'fit', factors.map(n => n.toFixed(4)),
    'bounds', fittedBounds.min.toArray().map(n => n.toFixed(3)), fittedBounds.max.toArray().map(n => n.toFixed(3)));
}
if (totalBytes > 48 * 1024) throw new Error(`Garage proxies exceed 48 KiB: ${totalBytes}`);
const source = `// Generated by scripts/assets/generate-garage-car-proxies.mjs from the existing low GLBs.
//// Model-space is already fitted exactly as for the production car; X/Y/Z positions are signed LE int16 in 1/${grid}m.
//// Each LE uint32 stores one triangle as three 10-bit indices, lowest first.
import { BufferAttribute, BufferGeometry } from 'three';

export const GARAGE_PROXY_SCALE = 1 / ${grid};
export const GARAGE_CAR_PROXY_DATA = ${JSON.stringify(result, null, 2)} as const;
export type GarageProxyModel = keyof typeof GARAGE_CAR_PROXY_DATA;

/** Creates one caller-owned geometry, already in the exact live fitting space. */
export function createGarageShimmerGeometry(id: string): BufferGeometry | undefined {
  if (!Object.hasOwn(GARAGE_CAR_PROXY_DATA, id)) return;
  const { positions, indices, bytes } = GARAGE_CAR_PROXY_DATA[id as GarageProxyModel];
  const view = new DataView(Uint8Array.from(atob(bytes), value => value.charCodeAt(0)).buffer);
  const vertices = new Float32Array(positions * 3);
  const triangles = new Uint16Array(indices);
  for (let i = 0; i < vertices.length; i++) vertices[i] = view.getInt16(i * 2, true) * GARAGE_PROXY_SCALE;
  for (let i = 0; i < triangles.length; i += 3) {
    const triangle = view.getUint32(vertices.length * 2 + i / 3 * 4, true);
    triangles[i] = triangle & 1023;
    triangles[i + 1] = (triangle >> 10) & 1023;
    triangles[i + 2] = triangle >> 20;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(vertices, 3));
  geometry.setIndex(new BufferAttribute(triangles, 1));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
`.replaceAll('//// ', '// ');
await writeFile(out, source);
console.log('Packed total:', totalBytes, 'bytes');
