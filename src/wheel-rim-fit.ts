import { BufferGeometry, type Mesh, type MeshStandardMaterial, type Object3D } from 'three';
import { CARS, type CarId } from './car-catalog.ts';

type FactoryTarget = { mesh: Mesh; fused?: true };
const CORNERS = ['fl', 'fr', 'rl', 'rr'] as const;
type Corner = typeof CORNERS[number];
type RimFit = {
  radius: number; face: number; depth: number;
  replace: readonly string[] | ((spin: Object3D, corner: Corner) => FactoryTarget[] | null);
};

function isMesh(node?: Object3D): node is Mesh {
  return node?.type === 'Mesh';
}

function riftfinFactory(spin: Object3D, corner: Corner): FactoryTarget[] | null {
  const node = spin.getObjectByName(`wheel_${corner}_wheel`);
  if (isMesh(node)) return !Array.isArray(node.material) && node.material.name === 'riftfin_trim' ? [{ mesh: node, fused: true }] : null;
  // The newer Riftfin export uses two material primitives, which GLTFLoader places in a Group.
  // Replace only the metal face; the original tyre (and its shadow) stays intact.
  if (node?.type !== 'Group' || node.children.length !== 2 || !node.children.every(isMesh)) return null;
  const parts = node.children as Mesh[];
  const hasMaterial = (part: Mesh, name: string) => !Array.isArray(part.material) && part.material.name === name;
  const rim = parts.find(part => hasMaterial(part, 'riftfin_rim'));
  return rim && parts.some(part => hasMaterial(part, 'riftfin_tyre')) ? [{ mesh: rim }] : null;
}

function cyanFactory(spin: Object3D, corner: Corner): FactoryTarget[] | null {
  // The exporter batches Cyan's barrel, hub and spokes by material under the spin pivot.
  // The cyan accent lip stays a separate mesh. Keep the rubber, caliper and disc intact.
  const face = spin.getObjectByName(`wheel_${corner}_spin_cyan_gt_rim`);
  const accent = spin.getObjectByName(`${corner}_rim_cyan`);
  if (!isMesh(face) || !isMesh(accent) || Array.isArray(face.material) || Array.isArray(accent.material)
    || face.material.name !== 'cyan_gt_rim' || accent.material.name !== 'cyan_gt_accent') return null;
  return [{ mesh: face }, { mesh: accent }];
}
/** Fit in authored wheel-spin space, before the existing display scale. GLB contract: face on +Z, outer radius 1. */
const FIT = {
  roadster: { radius: .357, face: .144, depth: .31, replace: ['barrel', 'blades', 'hub', 'inset'] },
  'crimson-gt': { radius: .255, face: .112, depth: .18, replace: ['barrel', 'hub', 'spokes'] },
  'riftfin-t2': { radius: .365, face: .134, depth: .25, replace: riftfinFactory },
  'solar-vortex-gt': { radius: .315, face: .128, depth: .17, replace: ['rim'] },
  'cyan-widebody-gt': { radius: .321, face: .147, depth: .27, replace: cyanFactory },
} as const satisfies Record<CarId, RimFit>;

function unitScale({ scale }: Object3D) {
  return scale.x === 1 && scale.y === 1 && scale.z === 1;
}

function targetAt(instance: Object3D, corner: Corner, replace: RimFit['replace']) {
  const base = `wheel_${corner}`, wheel = instance.getObjectByName(base);
  if (!wheel) return null;
  const spin = wheel.getObjectByName(`${base}_spin`);
  // bindGarageRig drives a centered X spin, directly or below one fixed axle offset.
  if (!spin || !unitScale(spin) || spin.position.lengthSq() !== 0
    || spin.quaternion.y !== 0 || spin.quaternion.z !== 0) return null;
  const axle = spin.parent;
  if (axle !== wheel && (axle?.parent !== wheel || !unitScale(axle) || Math.abs(axle.quaternion.w) !== 1)) return null;
  const side = corner.endsWith('l') ? -1 : 1;
  if (typeof replace === 'function') {
    const factory = replace(spin, corner);
    return factory && { spin, factory, side };
  }
  const parts = replace.map(part => wheel.getObjectByName(`${base}_${part}`));
  if (!parts.length || !parts.every(isMesh)) return null;
  const factory: FactoryTarget[] = parts.map(mesh => ({ mesh }));
  return { spin, factory, side };
}

export const RIM_CARS_BY_MODEL = new Map<string, CarId>(
  (Object.keys(CARS) as CarId[]).map(id => [CARS[id].model, id]),
);

export function createRimFitter(fits: Record<string, RimFit> = FIT) {
  const cutouts = new Map<BufferGeometry, { geometry: BufferGeometry; release: () => void }>();
  const retainedRubber = new WeakSet<BufferGeometry>();

  /** The Riftfin scan fuses the rim and tire in one mesh. Keep all rear faces and the original tread/sidewall;
   *  remove only the outboard face inside the new lip. The same cut indices work on both mirrored sides. */
  function retainRiftfinRubber(mesh: Mesh): BufferGeometry {
    const source = mesh.geometry;
    if (retainedRubber.has(source)) return source; // an equipped rim may already have made the cutout
    const cached = cutouts.get(source);
    if (cached) return cached.geometry;
    const center = mesh.position.x; // factory left mesh is rotated 180° on Y
    const side = mesh.quaternion.w < .5 ? -1 : 1;
    const a = source.attributes.position!;
    const index = source.index;
    const retained: number[] = [];
    const radius = .352;
    for (let i = 0; i < (index?.count ?? a.count); i += 3) {
      const v = index ? [index.getX(i), index.getX(i + 1), index.getX(i + 2)] : [i, i + 1, i + 2];
      const forward = v.some(j => a.getX(j) * mesh.scale.x + side * center > .004);
      const y = v.reduce((n, j) => n + a.getY(j), 0) * mesh.scale.y / 3;
      const z = v.reduce((n, j) => n + a.getZ(j), 0) * mesh.scale.z / 3;
      if (!forward || Math.hypot(y, z) >= radius) retained.push(...v);
    }
    const geometry = source.clone().setIndex(retained);
    retainedRubber.add(geometry);
    const release = () => {
      source.removeEventListener('dispose', release);
      cutouts.delete(source);
      geometry.dispose();
    };
    source.addEventListener('dispose', release);
    cutouts.set(source, { geometry, release });
    return geometry;
  }

  function prepare(instance: Object3D, car: string, template: Mesh<BufferGeometry, MeshStandardMaterial>, name = 'custom_wheel_rim') {
    const fit = fits[car];
    if (!fit || ![fit.radius, fit.face, fit.depth].every(n => Number.isFinite(n) && n > 0)) return null;
    const targets = CORNERS.map(corner => targetAt(instance, corner, fit.replace));
    if (targets.some(target => target === null)) return null; // all four or factory, never a partial install
    const placements = (targets as NonNullable<typeof targets[number]>[]).map(({ spin, factory, side }) => {
      const rim = template.clone(false);
      rim.name = name;
      rim.position.x = side * fit.face;
      rim.scale.set(side * fit.radius, fit.radius, fit.depth);
      rim.rotation.y = side * Math.PI / 2;
      const parts = factory.map(({ mesh, fused }) => ({
        mesh, rubber: fused ? retainRiftfinRubber(mesh) : undefined, visible: mesh.visible, geometry: mesh.geometry,
      }));
      return { spin, rim, parts, prior: undefined as Object3D | undefined, priorVisible: false };
    });
    return {
      show() {
        for (const placement of placements) {
          const { spin, rim, parts } = placement;
          placement.prior = name === 'custom_wheel_rim' ? undefined : spin.getObjectByName('custom_wheel_rim');
          if (placement.prior) {
            placement.priorVisible = placement.prior.visible;
            placement.prior.visible = false;
          }
          for (const part of parts) {
            part.visible = part.mesh.visible;
            part.geometry = part.mesh.geometry;
            if (part.rubber) part.mesh.geometry = part.rubber;
            else part.mesh.visible = false;
          }
          spin.add(rim); // no separate shadow caster or render pass
        }
      },
      hide() {
        for (const { rim, parts, prior, priorVisible } of placements) {
          if (prior) prior.visible = priorVisible;
          for (const part of parts) {
            if (part.rubber) part.mesh.geometry = part.geometry;
            else part.mesh.visible = part.visible;
          }
          rim.removeFromParent();
        }
      },
    };
  }
  function mount(instance: Object3D, car: string, template: Mesh<BufferGeometry, MeshStandardMaterial>) {
    const placement = prepare(instance, car, template);
    if (!placement) return null;
    placement.show();
    return placement.hide;
  }

  return {
    mount, prepare,
    dispose() {
      for (const { release } of cutouts.values()) release();
    },
  };
}
