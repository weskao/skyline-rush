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

/** Streams take two points per section; REACH is how many of them each way a line is smoothed over. A gentler SLOPE
 * floats off the body beside a wide fender, a steeper one cuts its corner: tests/airflow-car-fit.test.js holds both. */
const POINTS = SECTIONS * 2, REACH = 3, SLOPE = 1.4;
/** The measured grid steps from cell to cell. Triangle-weighted average over ±REACH points: a line, not a staircase. */
const ease = (values: number[]): number[] => values.map((_, i) => {
  let sum = 0;
  for (let j = -REACH; j <= REACH; j++) sum += (REACH + 1 - Math.abs(j)) * values[THREE.MathUtils.clamp(i + j, 0, values.length - 1)]!;
  return sum / (REACH + 1) ** 2;
});
/** A line over measured values, `step` apart: it ramps up to each one no steeper than SLOPE, then eases the corners. */
const envelope = (values: number[], step: number): number[] => ease(values.map((_, i) => Math.max(...values.map((value, j) => value - SLOPE * step * Math.abs(i - j)))));

type Surface = { points: THREE.Vector3[]; index: THREE.BufferAttribute | null };
/** A body part that moves for good, like a retractable roof: `pose(travel)` with 0 and 1 its settled ends. */
export type AirflowMotion = { parts: THREE.Object3D[]; pose(travel: number): void; samples: readonly number[] };

/** Only the final airflow fit needs to retain points and sample edges. `skip`: subtrees measured on their own. */
export function measureShellBounds(model: THREE.Object3D, vehicle = model, surfaces?: Surface[], skip?: ReadonlySet<THREE.Object3D>): THREE.Box3 {
  const bounds = new THREE.Box3();
  const scratch = new THREE.Vector3();
  // GLBs arrive detached with their own root transform. The procedural car may already be banked in world space.
  model.updateWorldMatrix(true, true);
  const toCar = model === vehicle ? vehicle.matrixWorld.clone().invert() : new THREE.Matrix4();
  function collect(object: THREE.Object3D): void {
    if (object !== model && (!object.visible || object.userData.followsBody || skip?.has(object))) return;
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
  return accumulate(measureShellBounds(model, vehicle, surfaces)).add(surfaces).profile;
}

/** A model with a part that moves for good: the profile of each settled end, and of the whole travel so one fit
 *  clears the body while it moves. The static body is measured once; only the moving parts are posed and added.
 *  All three share the closed shell's bounds, so 0 matches measureAirflowProfile of the closed pose. */
export function measureAirflowPoses(model: THREE.Object3D, vehicle: THREE.Object3D, motion: AirflowMotion): Record<0 | 1 | 'sweep', AirflowProfile> {
  const partsAt = (travel: number): Surface[] => {
    motion.pose(travel);
    return motion.parts.flatMap(part => {
      const surfaces: Surface[] = [];
      measureShellBounds(part, vehicle, surfaces); // an empty part falls back to a default box and keeps no surfaces
      return surfaces;
    });
  };
  const body: Surface[] = [], closed = partsAt(0);
  const bounds = measureShellBounds(model, vehicle, body, new Set(motion.parts));
  for (const { points } of closed) for (const point of points) bounds.expandByPoint(point);
  const still = accumulate(bounds).add(body), sweep = still.copy();
  for (const travel of motion.samples) sweep.add(partsAt(travel));
  const open = still.copy().add(partsAt(1));
  motion.pose(0);
  return { 0: still.add(closed).profile, 1: open.profile, sweep: sweep.profile };
}

/** Per-section extents and the cross-section grid over fixed bounds, added to one surface list at a time. */
function accumulate(bounds: THREE.Box3) {
  const { min, max } = bounds, span = new THREE.Vector3().subVectors(max, min), step = span.z / SECTIONS;
  const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
  const pitch = Math.max(.02, Math.min(span.z / SECTIONS, span.x / LANES, span.y / LAYERS));
  const cell = (value: number, from: number, size: number, count: number): number => clamp(Math.floor((value - from) / size * count), 0, count - 1);
  function create(profile: AirflowProfile) {
    const { sections, shape } = profile as Required<AirflowProfile>;
    function add(section: number, x: number, y: number): void {
      const span = sections[section]!;
      span.left = Math.min(span.left, x);
      span.right = Math.max(span.right, x);
      span.top = Math.max(span.top, y);
    }
    // Where a triangle edge crosses a section boundary: a sparse mesh can span the whole hood with no vertex inside.
    function edge(a: THREE.Vector3, b: THREE.Vector3): void {
      if (a.z > b.z) [a, b] = [b, a];
      const first = cell(a.z, min.z, span.z, SECTIONS), last = cell(b.z, min.z, span.z, SECTIONS);
      for (let i = first + 1; i <= last; i++) {
        const t = (min.z + i * step - a.z) / (b.z - a.z);
        const x = lerp(a.x, b.x, t), y = lerp(a.y, b.y, t);
        add(i - 1, x, y);
        add(i, x, y);
      }
    }
    function mark(x: number, y: number, z: number): void {
      const section = shape[cell(z, min.z, span.z, SECTIONS)]!, lane = cell(x, min.x, span.x, LANES);
      if (y > section.crown[lane]!) section.crown[lane] = y;
      const side = section.sides[cell(y, min.y, span.y, LAYERS)]!;
      if (x < side[0]) side[0] = x;
      if (x > side[1]) side[1] = x;
    }
    const self = {
      profile,
      add(surfaces: Surface[]) {
        for (const { points, index } of surfaces) {
          for (const point of points) { add(cell(point.z, min.z, span.z, SECTIONS), point.x, point.y); mark(point.x, point.y, point.z); }
          const at = (i: number): THREE.Vector3 => points[index ? index.getX(i) : i]!;
          for (let i = 0; i + 2 < (index?.count ?? points.length); i += 3) {
            const a = at(i), b = at(i + 1), c = at(i + 2);
            edge(a, b);
            edge(b, c);
            edge(c, a);
            // Rasterise the triangle at the grid pitch so a large sparse panel still marks the cells it covers.
            const steps = Math.min(48, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / pitch));
            if (steps < 2) continue; // a triangle within one cell is marked by its corners
            for (let u = 0; u <= steps; u++) for (let v = 0; u + v <= steps; v++) {
              if ((u === 0 || u === steps) && v === 0 || u === 0 && v === steps) continue; // corners
              const s = u / steps, t = v / steps, r = 1 - s - t;
              mark(a.x * r + b.x * s + c.x * t, a.y * r + b.y * s + c.y * t, a.z * r + b.z * s + c.z * t);
            }
          }
        }
        return self;
      },
      copy: () => create({
        bounds, sections: sections.map(section => ({ ...section })),
        shape: shape.map(({ crown, sides }) => ({ crown: [...crown], sides: sides.map(([left, right]): [number, number] => [left, right]) })),
      }),
    };
    return self;
  }
  return create({
    bounds, sections: Array.from({ length: SECTIONS }, () => ({ left: Infinity, right: -Infinity, top: -Infinity })),
    shape: Array.from({ length: SECTIONS }, (): Shape => ({
      crown: Array<number>(LANES).fill(-Infinity), sides: Array.from({ length: LAYERS }, (): [number, number] => [Infinity, -Infinity]),
    })),
  });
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
  const stations = Array.from({ length: POINTS + 1 }, (_, i) => i / POINTS), spans = stations.map(sample);
  const step = depth / POINTS, left = ease(spans.map(s => s.left)), right = ease(spans.map(s => s.right)), top = ease(spans.map(s => s.top));
  const paths: { points: Point[]; type: number; side: number }[] = [];
  const add = (points: Point[], type: number, side = 0): void => { paths.push({ points, type, side }); };

  for (const lane of [-.68, -.34, 0, .34, .68]) {
    const x = stations.map((_, i) => THREE.MathUtils.lerp(left[i]!, right[i]!, (lane + 1) * .5));
    const y = envelope(stations.map((t, i) => crownAt(t, x[i]!, spans[i]!.top)), step);
    const roof = stations.map((t, i): Point => [x[i]!, y[i]! + CLEARANCE, z(t)]);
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
      const y = top.map(value => Math.max(.25, value * level));
      const x = envelope(stations.map((t, i) => side * outside(t, y[i]!)), step);
      const points = stations.map((t, i): Point => [side * x[i]!, y[i]!, z(t)]);
      const [tailX, tailY] = points.at(-1)!;
      add([[center + side * width * .33, y[0]!, z(-.32)], ...points, [tailX + side * width * .23, tailY, z(1.74)]], 0, side);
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
