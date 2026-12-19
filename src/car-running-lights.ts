import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial, Raycaster, Vector3, type Object3D } from 'three';
import { clearDay } from './track-look.ts';

export function bindProceduralHeadlamps(car: Object3D, update: (night: boolean) => void) {
  const lamps = new Map<MeshStandardMaterial, number>(), clones = new Map<MeshStandardMaterial, MeshStandardMaterial>();
  const concealed = new Set<Object3D>();
  car.traverse(object => {
    const mesh = object as Mesh<BufferGeometry, MeshStandardMaterial>;
    if (!mesh.isMesh || !frontLampMesh(mesh) || !mesh.material.isMeshStandardMaterial) return;
    // A lamp concealed by day (the Roadster's corner headlamps) is revealed with the night lamps.
    for (let parent = mesh.parent; parent && parent !== car; parent = parent.parent) if (!parent.visible) concealed.add(parent);
    const source = mesh.material;
    const lamp = mesh.userData.mergedPartNames ? source : clones.get(source) ?? source.clone();
    clones.set(source, lamp);
    lamps.set(lamp, lamp.emissiveIntensity);
    mesh.material = lamp;
  });
  let active = false;
  return (night: boolean) => {
    if (active === night) return;
    active = night;
    for (const [lamp, day] of lamps) lamp.emissiveIntensity = night ? nightFrontPower(day) : day;
    for (const group of concealed) group.visible = night;
    update(night);
  };
}

const darkTracks = new Set(['neon', 'tokyo', 'aurora', 'cosmic', 'stormline-megacity', 'volcanic-crown', 'monsoon-ruins', 'frostbite-canyon']);
const visibilityPresets = new Set(['night', 'aurora', 'dusk', 'rain', 'fog']);
interface Section { type: string; from: number; to: number }

/** Scene data, not bloom or graphics quality, decides whether the race lamps are on. */
export function nightRunningLights(track: string, preset: string, sections: readonly Section[], distance: number): boolean {
  return visibilityPresets.has(preset) || (!clearDay(track, preset) && preset !== 'day' && darkTracks.has(track))
    || track === 'alpine' && sections.some(s =>
      (s.type === 'tunnel' || s.type === 'boost-tunnel') && distance >= s.from && distance < s.to);
}

export function setNightRunningLights(car: Object3D, night: boolean): void {
  car.userData.nightRunningLights = night;
  car.userData.headlamps?.(night);
}

export function frontLampMesh(mesh: Mesh): boolean {
  return /^(headlamp|roadster front light blade|roadster triangular headlamp|static_cyan_gt_lamp)$/i.test(mesh.name)
    || (mesh.userData.mergedPartNames as string[] | undefined)?.includes('Roadster triangular headlamp') === true;
}

export const nightFrontPower = (day: number): number => Math.max(1.8, day * 1.25);

const projected = new WeakMap<BufferGeometry, Map<boolean, Float32BufferAttribute>>();

type Strip = readonly [innerX: number, outerX: number, innerY: number, outerY: number, height: number, outerHeight?: number];
// Placement in the unscaled car's metres, following its authored lens lines.
const riftfinFront: Strip[] = [[.59, .96, .59, .66, .026], [.62, .93, .545, .604, .018]];
const riftfinRear: Strip[] = [[.25, 1.02, .66, .78, .029]];
const solarFront: Strip[] = [[.49, .92, .53, .74, .034]];
// Stratosway R2 corner headlamps above the blade, measured on reference photo 05 at the shell's scale (1.19 m
// half-width, blade at .62 m): per side an inverted triangle, inner top (.77, .776), outer top (.968, .81) and
// lower apex (.898, .675). Stations are (x, lower edge, upper edge).
const r2Corner = [[.77, .775, .777], [.834, .7255, .787], [.898, .675, .798], [.933, .7425, .804],
  [.968, .809, .811]] as const;
const r2Front: Strip[] = r2Corner.slice(1).map(([x, low, high], i) => {
  const [x0, low0, high0] = r2Corner[i];
  return [x0, x, (low0 + high0) / 2, (low + high) / 2, high0 - low0, high - low];
});
const LENS_STRIPS: Record<string, { front?: Strip[], rear?: Strip[] }> = {
  'riftfin-t2': { front: riftfinFront, rear: riftfinRear },
  'solar-vortex-gt': { front: solarFront },
  roadster2: { front: r2Front },
};

/** Imported shells lacking standalone lamps get a thin projected lens on their real surface.
 *  Project once at binding, not during rendering. Both LODs use the same car-space design. */
export function fitRunningLens(instance: Object3D, model: string, front: boolean): Mesh<BufferGeometry, MeshStandardMaterial> | undefined {
  const strips = LENS_STRIPS[model]?.[front ? 'front' : 'rear'];
  if (!strips) return;
  const body = instance.getObjectByName('body');
  if (!(body instanceof Mesh)) return;
  let bodyCache = projected.get(body.geometry);
  if (!bodyCache) projected.set(body.geometry, bodyCache = new Map());
  let vertices = bodyCache.get(front);
  if (!vertices) {
    vertices = projectStrips(instance, body, strips, front);
    if (!vertices.count) return;
    bodyCache.set(front, vertices);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', vertices.clone());
  geometry.computeVertexNormals();
  const material = new MeshStandardMaterial({
    name: front ? 'front running lens' : 'rear running lens',
    color: front ? '#8bb1bd' : '#69171a', emissive: new Color(front ? '#d7f5ff' : '#ff2634'),
    emissiveIntensity: 0, side: DoubleSide, roughness: .55,
  });
  const lens = new Mesh(geometry, material);
  lens.name = material.name;
  lens.visible = false;
  instance.add(lens);
  return lens;
}

function projectStrips(instance: Object3D, body: Mesh, strips: Strip[], front: boolean): Float32BufferAttribute {
  const trim = instance.getObjectByName('body_trim');
  const shell = trim ? [body, trim] : [body];
  instance.updateWorldMatrix(true, true);
  const direction = new Vector3(0, 0, front ? 1 : -1).transformDirection(instance.matrixWorld);
  const ray = new Raycaster();
  const positions: number[] = [];
  for (const [from, to, y0, y1, h0, h1 = h0] of strips) for (const side of [-1, 1]) {
    // A lens taller than 4 cm gets rows, so it follows a curved shell instead of cutting under it.
    const rows = Math.ceil(Math.max(h0, h1) / .04);
    let previous: Vector3[] | undefined;
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, x = side * (from + (to - from) * t), y = y0 + (y1 - y0) * t, height = h0 + (h1 - h0) * t;
      const sample = (v: number) => {
        const origin = instance.localToWorld(new Vector3(x, v, front ? -8 : 8));
        ray.set(origin, direction);
        const hit = ray.intersectObjects(shell, false)[0];
        if (!hit) return undefined;
        const point = instance.worldToLocal(hit.point);
        point.z += front ? -.009 : .009;
        return point;
      };
      const column: Vector3[] = [];
      for (let r = 0; r <= rows; r++) {
        const point = sample(y + height * (r / rows - .5));
        if (point) column.push(point);
      }
      if (column.length === rows + 1) {
        if (previous) for (let r = 0; r < rows; r++) {
          const [a, b, c, d] = [previous[r], previous[r + 1], column[r], column[r + 1]];
          for (const p of [a, b, c, c, b, d]) positions.push(p.x, p.y, p.z);
        }
        previous = column;
      } else previous = undefined;
    }
  }
  return new Float32BufferAttribute(positions, 3);
}
