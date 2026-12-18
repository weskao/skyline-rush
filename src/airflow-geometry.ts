import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const SECTIONS = 24;
/** Cross-section grid: crown heights across the width and side extents up the height, per section. */
const LANES = 32, LAYERS = 24;
export const CLEARANCE = .18;
/** Equipped airflow skin motion per pattern p: base + p * step, in units of the fitted motion scale. */
export const SKIN_MOTION = { ripple: [.025, .024], sway: [.045, .012] } as const;
type Section = { left: number; right: number; top: number };
/** crown[lane]: highest surface over that slice of the width; sides[layer]: [left, right] at that slice of the height. */
type Shape = { crown: number[]; sides: [left: number, right: number][] };
export type AirflowProfile = { bounds: THREE.Box3; sections: Section[]; shape?: Shape[] };
type Point = [x: number, y: number, z: number];

type Surface = { points: THREE.Vector3[]; index: THREE.BufferAttribute | null };

/** Only the final airflow fit needs to retain points and sample edges. */
export function measureShellBounds(model: THREE.Object3D, vehicle = model, surfaces?: Surface[]): THREE.Box3 {
  const bounds = new THREE.Box3();
  const scratch = new THREE.Vector3();
  // GLBs arrive detached with their own root transform. The procedural car may already be banked in world space.
  model.updateWorldMatrix(true, true);
  const toCar = model === vehicle ? vehicle.matrixWorld.clone().invert() : new THREE.Matrix4();
  function collect(object: THREE.Object3D): void {
    if (object !== model && (!object.visible || object.userData.followsBody)) return;
    const mesh = object as THREE.Mesh;
    const vertices = mesh.isMesh && mesh.geometry.getAttribute('position');
    if (vertices) {
      const transform = new THREE.Matrix4().multiplyMatrices(toCar, mesh.matrixWorld);
      const points = surfaces && new Array<THREE.Vector3>(vertices.count);
      for (let i = 0; i < vertices.count; i++) {
        const point = (points ? new THREE.Vector3() : scratch).fromBufferAttribute(vertices, i).applyMatrix4(transform);
        bounds.expandByPoint(point);
        if (points) points[i] = point;
      }
      if (points) surfaces!.push({ points, index: mesh.geometry.index });
    }
    for (const child of object.children) collect(child);
  }
  collect(model);
  const size = bounds.getSize(new THREE.Vector3());
  if (!Number.isFinite(size.lengthSq()) || Math.min(size.x, size.z) < .01) {
    bounds.set(new THREE.Vector3(-1.22, 0, -2.5), new THREE.Vector3(1.22, 1.5, 2.5));
    if (surfaces) surfaces.length = 0;
  }
  return bounds;
}

/** Sample the visible neutral-pose shell in car coordinates, once per model or LOD change. */
export function measureAirflowProfile(model: THREE.Object3D, vehicle = model): AirflowProfile {
  const surfaces: Surface[] = [];
  const bounds = measureShellBounds(model, vehicle, surfaces);
  const { min, max } = bounds, step = (max.z - min.z) / SECTIONS;
  const sections = Array.from({ length: SECTIONS }, () => ({ left: Infinity, right: -Infinity, top: -Infinity }));
  const sectionAt = (z: number): number => THREE.MathUtils.clamp(Math.floor((z - min.z) / step), 0, SECTIONS - 1);
  function add(section: number, x: number, y: number): void {
    const span = sections[section]!;
    span.left = Math.min(span.left, x);
    span.right = Math.max(span.right, x);
    span.top = Math.max(span.top, y);
  }
  function edge(a: THREE.Vector3, b: THREE.Vector3): void {
    if (a.z > b.z) [a, b] = [b, a];
    const first = sectionAt(a.z), last = sectionAt(b.z);
    for (let i = first + 1; i <= last; i++) {
      const t = (min.z + i * step - a.z) / (b.z - a.z);
      const x = THREE.MathUtils.lerp(a.x, b.x, t), y = THREE.MathUtils.lerp(a.y, b.y, t);
      add(i - 1, x, y);
      add(i, x, y);
    }
  }
  for (const { points, index } of surfaces) {
    for (const point of points) add(sectionAt(point.z), point.x, point.y);
    const at = (i: number): THREE.Vector3 => points[index ? index.getX(i) : i]!;
    // Include where triangle edges cross a section boundary. Sparse meshes can span
    // the whole hood or roof with no vertex inside an intermediate section.
    for (let i = 0; i + 2 < (index?.count ?? points.length); i += 3) {
      const a = at(i), b = at(i + 1), c = at(i + 2);
      edge(a, b);
      edge(b, c);
      edge(c, a);
    }
  }
  return { bounds, sections, shape: measureShape(bounds, surfaces) };
}

/** Rasterise every triangle at the grid pitch so a large sparse panel still marks the cells it covers. */
function measureShape({ min, max }: THREE.Box3, surfaces: { points: THREE.Vector3[]; index: THREE.BufferAttribute | null }[]): Shape[] {
  const shape = Array.from({ length: SECTIONS }, (): Shape => ({
    crown: Array<number>(LANES).fill(-Infinity), sides: Array.from({ length: LAYERS }, (): [number, number] => [Infinity, -Infinity]),
  }));
  const span = new THREE.Vector3().subVectors(max, min), clamp = THREE.MathUtils.clamp;
  if (!surfaces.length) return shape;
  const pitch = Math.max(.02, Math.min(span.z / SECTIONS, span.x / LANES, span.y / LAYERS));
  const cell = (value: number, from: number, size: number, count: number): number => clamp(Math.floor((value - from) / size * count), 0, count - 1);
  function mark(x: number, y: number, z: number): void {
    const section = shape[cell(z, min.z, span.z, SECTIONS)]!, lane = cell(x, min.x, span.x, LANES);
    if (y > section.crown[lane]!) section.crown[lane] = y;
    const side = section.sides[cell(y, min.y, span.y, LAYERS)]!;
    if (x < side[0]) side[0] = x;
    if (x > side[1]) side[1] = x;
  }
  for (const { points, index } of surfaces) {
    for (const { x, y, z } of points) mark(x, y, z);
    const at = (i: number): THREE.Vector3 => points[index ? index.getX(i) : i]!;
    for (let i = 0; i + 2 < (index?.count ?? points.length); i += 3) {
      const a = at(i), b = at(i + 1), c = at(i + 2);
      const steps = Math.min(48, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / pitch));
      if (steps < 2) continue; // a triangle within one cell is marked by its corners
      for (let u = 0; u <= steps; u++) for (let v = 0; u + v <= steps; v++) {
        if ((u === 0 || u === steps) && v === 0 || u === 0 && v === steps) continue; // corners
        const s = u / steps, t = v / steps, r = 1 - s - t;
        mark(a.x * r + b.x * s + c.x * t, a.y * r + b.y * s + c.y * t, a.z * r + b.z * s + c.z * t);
      }
    }
  }
  return shape;
}

// Skin motion is authored for a car this size (procedural Roadster, rounded); other cars scale it.
const MOTION_REFERENCE = { width: 2.4, height: 1.4 };

/** Every size-dependent airflow number, derived from the measured shell. No per-car constants. */
export function airflowFrame({ bounds: { min, max } }: AirflowProfile) {
  const width = max.x - min.x, length = max.z - min.z, centerX = (min.x + max.x) * .5;
  return {
    pressure: { x: centerX, z: (min.z + max.z) * .5, width: width * .86, length: length * .92 },
    wakeRange: [max.z, max.z + length * .72] as const,
    motionScale: [width / MOTION_REFERENCE.width, Math.max(0, max.y) / MOTION_REFERENCE.height] as const,
    trail: { x: centerX, y: max.y * .4, z: max.z, halfWidth: width * .26 }, // dash ribbon / roll wake leave the tail
  };
}

/** A single draw for roof, flank, underbody and wake paths. Only positions depend on the model. */
export function streamGeometry({ bounds: { min, max }, sections, shape }: AirflowProfile): THREE.BufferGeometry {
  const depth = max.z - min.z, width = max.x - min.x, center = (min.x + max.x) * .5, height = max.y - min.y;
  const z = (t: number): number => min.z + t * depth;
  const sample = (t: number): Section => {
    const i = Math.min(SECTIONS - 1, Math.floor(t * SECTIONS));
    const spans = sections.slice(Math.max(0, i - 1), i + 2);
    const left = Math.min(...spans.map(s => s.left)), right = Math.max(...spans.map(s => s.right));
    const top = Math.max(...spans.map(s => s.top));
    return Number.isFinite(top) ? { left, right, top } : { left: min.x, right: max.x, top: max.y };
  };
  // A station sits on the boundary of two sections and its tube spans both: measure those two only.
  const near = (t: number): Shape[] => {
    const i = Math.round(t * SECTIONS);
    return shape?.slice(Math.max(0, i - 1), i + 1) ?? [];
  };
  /** The cells within half a cell of a normalised value: a tube only needs its own slice, not its neighbours'. */
  const cells = (value: number, count: number): number[] => {
    const from = Math.floor(value * count - .5), to = Math.floor(value * count + .5);
    return [from, to].filter((i, n, all) => i >= 0 && i < count && all.indexOf(i) === n);
  };
  /** Height of the body under x near station t, so a lane over a low fender is not lifted to the cabin roof. */
  const crownAt = (t: number, x: number, fallback: number): number => {
    let y = -Infinity;
    for (const cell of near(t)) for (const lane of cells((x - min.x) / width, LANES)) y = Math.max(y, cell.crown[lane]!);
    return Number.isFinite(y) ? y : fallback;
  };
  /** The body's outer edge on one side at height y near station t, so a line beside a narrow cabin is not pushed out. */
  const sideAt = (t: number, y: number, side: number, fallback: number): number => {
    let x = side < 0 ? Infinity : -Infinity;
    for (const cell of near(t)) for (const layer of cells((y - min.y) / height, LAYERS)) {
      const [left, right] = cell.sides[layer]!;
      x = side < 0 ? Math.min(x, left) : Math.max(x, right);
    }
    return Number.isFinite(x) ? x : fallback;
  };
  const stations = Array.from({ length: SECTIONS + 1 }, (_, i) => ({ t: i / SECTIONS, ...sample(i / SECTIONS) }));
  const paths: { points: Point[]; type: number; side: number }[] = [];
  const add = (points: Point[], type: number, side = 0): void => { paths.push({ points, type, side }); };

  for (const lane of [-.68, -.34, 0, .34, .68]) {
    const roof = stations.map(({ t, left, right, top }): Point => {
      const x = THREE.MathUtils.lerp(left, right, (lane + 1) * .5);
      return [x, crownAt(t, x, top) + CLEARANCE, z(t)];
    });
    const [noseX, noseY] = roof[0]!, [tailX, tailY] = roof.at(-1)!;
    add([[noseX, noseY * .65, z(-.36)], ...roof, [tailX, tailY * .94, z(1.18)],
      [center + (tailX - center) * 1.25, tailY * .78, z(1.7)]], 0);
  }
  for (const side of [-1, 1]) {
    const edge = ({ left, right }: Pick<Section, 'left' | 'right'>): number => side < 0 ? left : right;
    /** Clear of the body at every listed height near station t. */
    const outside = (t: number, ...heights: number[]): number => side * CLEARANCE + heights
      .map(y => sideAt(t, y, side, edge(sample(t)))).reduce((a, b) => side < 0 ? Math.min(a, b) : Math.max(a, b));
    const flank = (t: number, level: number): number => Math.max(.25, sample(t).top * level);
    for (const level of [.34, .6, .83]) {
      // Twice as many points as roof lanes: the line's height steps with the roof, and a curve between sparse points
      // would cut across a wide shoulder where it dips. The tube's segment count does not change.
      const points = Array.from({ length: SECTIONS * 2 + 1 }, (_, i): Point => {
        const t = i / (SECTIONS * 2), y = flank(t, level), half = 1 / (SECTIONS * 2);
        const toward = (at: number): number => (y + flank(THREE.MathUtils.clamp(at, 0, 1), level)) * .5;
        return [outside(t, toward(t - half), y, toward(t + half)), y, z(t)];
      });
      add([[center + side * width * .33, flank(0, level), z(-.32)], ...points,
        [outside(1, flank(1, level)) + side * width * .23, flank(1, level), z(1.74)]], 0, side);
    }
    for (const t of [.23, .79]) {
      const x = outside(t, flank(t, .38), flank(t, .75));
      add([[x, flank(t, .38), z(t - .13)], [x + side * .06, flank(t, .75), z(t)],
        [x + side * .11, flank(t, .45), z(t + .14)], [x + side * width * .16, flank(t, .38), z(t + .5)]], 2, side);
    }
    for (const t of [.36, .5, .65]) {
      add([[center + side * width * .94, .12, z(t - .2)], [center + side * width * .53, .14, z(t - .1)],
        [center + side * width * .29, .17, z(t)], [center + side * width * .12, .2, z(t + .12)],
        [center + side * width * .12, .18, z(1.02)], [center + side * width * .18, .25, z(1.3)]], 1, side);
    }
    const tail = sample(.96), x = outside(.96, tail.top), y = tail.top + CLEARANCE;
    add([[x, y, z(.9)], [x, y, z(1.03)], [x + side * width * .08, y * .94, z(1.2)],
      [x + side * width * .13, y * 1.1, z(1.4)], [x, y * .94, z(1.8)]], 2, side);
  }
  const pieces = paths.map(({ points, type, side }, index) => {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, 'centripetal');
    const geo = new THREE.TubeGeometry(curve, 64, type === 1 ? .014 : .011, 4, false);
    geo.setAttribute('flowType', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count).fill(type), 1));
    // Animated skin offsets lift roof lines, push flank lines outward and keep suction lines flat.
    const outward = new Float32Array(geo.attributes.position.count * 2);
    for (let i = 0; i < outward.length; i += 2) {
      outward[i] = side;
      outward[i + 1] = side === 0 ? 1 : 0;
    }
    geo.setAttribute('flowOutward', new THREE.BufferAttribute(outward, 2));
    geo.setAttribute('lane', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count).fill(index / paths.length), 1));
    return geo;
  });
  const geometry = mergeGeometries(pieces);
  pieces.forEach(geo => geo.dispose());
  return geometry;
}
