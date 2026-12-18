import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial, Raycaster, Vector3, type Object3D } from 'three';
import { clearDay } from './track-look.ts';

export function bindProceduralHeadlamps(car: Object3D, update: (night: boolean) => void) {
  const lamps = new Map<MeshStandardMaterial, number>(), clones = new Map<MeshStandardMaterial, MeshStandardMaterial>();
  car.traverse(object => {
    const mesh = object as Mesh<BufferGeometry, MeshStandardMaterial>;
    if (!mesh.isMesh || !frontLampMesh(mesh) || !mesh.material.isMeshStandardMaterial) return;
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

type Strip = readonly [innerX: number, outerX: number, innerY: number, outerY: number, height: number];
// Placement in the unscaled car's metres, following its authored lens lines.
const riftfinFront: Strip[] = [[.59, .96, .59, .66, .026], [.62, .93, .545, .604, .018]];
const riftfinRear: Strip[] = [[.25, 1.02, .66, .78, .029]];
const solarFront: Strip[] = [[.49, .92, .53, .74, .034]];

/** Imported shells lacking standalone lamps get a thin projected lens on their real surface.
 *  Project once at binding, not during rendering. Both LODs use the same car-space design. */
export function fitRunningLens(instance: Object3D, model: string, front: boolean): Mesh<BufferGeometry, MeshStandardMaterial> | undefined {
  const strips = model === 'riftfin-t2' ? front ? riftfinFront : riftfinRear : model === 'solar-vortex-gt' && front ? solarFront : [];
  if (!strips.length) return;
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
  for (const [from, to, y0, y1, height] of strips) for (const side of [-1, 1]) {
    let previous: [Vector3, Vector3] | undefined;
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, x = side * (from + (to - from) * t), y = y0 + (y1 - y0) * t;
      const sample = (v: number) => {
        const origin = instance.localToWorld(new Vector3(x, v, front ? -8 : 8));
        ray.set(origin, direction);
        const hit = ray.intersectObjects(shell, false)[0];
        if (!hit) return undefined;
        const point = instance.worldToLocal(hit.point);
        point.z += front ? -.009 : .009;
        return point;
      };
      const low = sample(y - height / 2), high = sample(y + height / 2);
      if (low && high) {
        if (previous) for (const p of [previous[0], previous[1], low, low, previous[1], high]) positions.push(p.x, p.y, p.z);
        previous = [low, high];
      } else previous = undefined;
    }
  }
  return new Float32BufferAttribute(positions, 3);
}
