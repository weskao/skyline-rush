// The street vendors without their GLB: Low tier (which loads no kit) and a failed load. The same pavement poses and
// instanced layer (tokyo-yatai.ts), drawn as merged boxes. Wall props need the kit houses, so they are left out.
import { BoxGeometry, BufferAttribute, Color, Group, Mesh, MeshStandardMaterial, type BufferGeometry, type Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RACE_TRACKS } from './race-tracks.ts';
import { skipHiddenMatrixWork } from './scene-matrix-culling.ts';
import { createClashIndex, placedSlabs, type LocalBox } from './tokyo-clash.ts';
import { streamedPlan } from './tokyo-clearance.ts';
import { createTokyoYatai } from './tokyo-yatai.ts';
import { TOKYO_YATAI_BOXES, tokyoYataiPlan, type YataiItem } from './tokyo-yatai-plan.ts';
import { trackPoint } from './track-paths.ts';
import { detailSetPlan, SCENERY_CHUNK_METRES, tokyoPropSlabs } from './world-tour-scenery.js';

/** A box in fractions of the piece's clearance box (0..1 on x, y, z), so a stand-in can never outgrow it. */
type Part = readonly [hex: string, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, role?: 'lamp' | 'noren'];

const LANTERN_PAPER = '#f24533';
const stall = (cloth: string): Part[] => [
  ['#7a4a2b', .1, 0, .15, .9, .4, .7], ['#c08a55', .06, .4, .15, .94, .44, .8], // counter and top
  ['#4a2f20', .1, .4, .17, .13, .87, .21], ['#4a2f20', .87, .4, .17, .9, .87, .21],
  ['#4a2f20', .1, .4, .66, .13, .87, .7], ['#4a2f20', .87, .4, .66, .9, .87, .7],
  ['#2c2f3a', 0, .87, 0, 1, 1, 1], [cloth, .1, .74, .72, .9, .87, .74, 'noren'],
  ['#5a3a26', .2, 0, .85, .3, .22, .99], ['#5a3a26', .65, 0, .85, .75, .22, .99], // stools
  [LANTERN_PAPER, .01, .6, .8, .09, .84, .92, 'lamp'], [LANTERN_PAPER, .91, .6, .8, .99, .84, .92, 'lamp'],
];
const stallFar = (cloth: string): Part[] => [['#7a4a2b', .1, 0, .15, .9, .44, .7], ['#2c2f3a', 0, .87, 0, 1, 1, 1], [cloth, .1, .62, .5, .9, .87, .7]];
const vending = (hex: string): Part[] => [
  ['#bcbcb0', 0, 0, 0, 1, 1, .9], [hex, .1, .8, .9, .9, .92, 1],
  ['#bcd2d9', .1, .45, .9, .9, .8, 1, 'lamp'], ['#1c1e24', .15, .12, .9, .85, .24, 1],
];
const plant = (top: number): Part[] => [['#8a5a44', .2, 0, .2, .8, .3, .8], ['#3f6b45', 0, .3, 0, 1, top, 1]];
const PARTS: Record<string, Part[]> = {
  yatai_ramen: stall('#b8332a'), yatai_ramen_far: stallFar('#b8332a'),
  yatai_oden: stall('#26335c'), yatai_oden_far: stallFar('#27427a'),
  vending_machine: vending('#b7372f'), vending_machine_wide: vending('#2d5d93'),
  potted_plant: plant(1), potted_plant_tall: plant(1),
  menu_board: [['#6b452c', .05, 0, .3, .15, .5, .7], ['#6b452c', .85, 0, .3, .95, .5, .7], ['#e8dcc0', 0, .4, .35, 1, 1, .65]],
};

function geometry(parts: Part[], [ax, ay, az, bx, by, bz]: LocalBox): BufferGeometry {
  const w = bx - ax, h = by - ay, d = bz - az, colour = new Color();
  const boxes = parts.map(([hex, x0, y0, z0, x1, y1, z1]) => {
    const piece = new BoxGeometry((x1 - x0) * w, (y1 - y0) * h, (z1 - z0) * d)
      .translate(ax + (x0 + x1) / 2 * w, ay + (y0 + y1) / 2 * h, az + (z0 + z1) / 2 * d);
    colour.set(hex);
    const colours = new Float32Array(piece.attributes.position!.count * 3);
    for (let i = 0; i < colours.length; i += 3) colour.toArray(colours, i);
    return piece.setAttribute('color', new BufferAttribute(colours, 3));
  });
  const merged = mergeGeometries(boxes)!;
  for (const piece of boxes) piece.dispose();
  return merged;
}

/** One node per plan name: a lit-by-the-scene body and, on the stalls, the lantern boxes as a lamp. */
export function tokyoVendorKit(): Group {
  const body = new MeshStandardMaterial({ name: 'Street structure', vertexColors: true, roughness: .85 });
  // The vendor layer combines emission with the baked colors and dims the glow in daylight.
  const lamp = new MeshStandardMaterial({ name: 'Lantern paper', vertexColors: true, emissive: 0xff765f, emissiveIntensity: 1.85 });
  const drinks = new MeshStandardMaterial({ name: 'Amber fixtures', vertexColors: true, emissive: 0xffffff });
  const kit = new Group();
  for (const [name, parts] of Object.entries(PARTS)) {
    const node = new Group(), bounds = TOKYO_YATAI_BOXES[name.replace(/_far$/, '')]![0]!;
    node.name = name;
    node.add(new Mesh(geometry(parts.filter(part => !part[7]), bounds), body));
    const lit = parts.filter(part => part[7] === 'lamp'), noren = parts.filter(part => part[7] === 'noren');
    if (noren.length) {
      const y = bounds[1] + .87 * (bounds[4] - bounds[1]), z = bounds[2] + .73 * (bounds[5] - bounds[2]);
      const cloth = new Mesh(geometry(noren, bounds).translate(0, -y, -z), body);
      cloth.name = name + '_noren';
      cloth.position.set(0, y, z);
      node.add(cloth);
    }
    if (lit.length) {
      const stall = name.startsWith('yatai_');
      const y = stall ? bounds[1] + .84 * (bounds[4] - bounds[1]) : 0;
      const z = stall ? bounds[2] + .86 * (bounds[5] - bounds[2]) : 0;
      const light = new Mesh(geometry(lit, bounds).translate(0, -y, -z), stall ? lamp : drinks);
      if (stall) light.name = name + '_lantern';
      light.position.set(0, y, z);
      node.add(light);
    }
    kit.add(node);
  }
  return kit;
}

let plan: YataiItem[] | undefined;
/** The pavement vendors that also stand clear of the props the street draws without its kit (shops, signs, details). */
export function tokyoVendorFallbackPlan(): YataiItem[] {
  if (plan) return plan;
  const street = createClashIndex<null>();
  for (let chunk = 0; chunk * SCENERY_CHUNK_METRES <= RACE_TRACKS.tokyo.length; chunk++) {
    for (const prop of [...streamedPlan(chunk), ...detailSetPlan('tokyo', chunk, 'low', null, true)]) street.add(tokyoPropSlabs(prop), null);
  }
  return plan = tokyoYataiPlan().filter(item => !item.host && Object.hasOwn(PARTS, item.node)
    && street.clash(placedSlabs(item, TOKYO_YATAI_BOXES[item.node]!)) === undefined);
}

/** Built once, outside a race, the first time it is needed; then only shown, moved and streamed. */
export function createTokyoVendorFallback(scene: Object3D, dataset: Record<string, string | undefined> = {}) {
  let built: { layer: ReturnType<typeof createTokyoYatai>; kit: Group } | undefined;
  let drawnAt = NaN, loop = false, on = false;
  return {
    /** True when it just joined the scene: its programs need the warmup. */
    update(needed: boolean, distance: number, endless: boolean, quality: string, racing: boolean, sunny: boolean, time = NaN, reducedMotion = false): boolean {
      let joined = false;
      if (needed && !built && !racing) {
        const kit = tokyoVendorKit(), layer = createTokyoYatai(tokyoVendorFallbackPlan, kit.children.map(node => node.name));
        layer.attach(kit);
        scene.add(skipHiddenMatrixWork(layer.root));
        built = { layer, kit };
        joined = true;
      }
      if (!built) return false;
      if (needed !== on) dataset.tokyoVendors = (on = needed) ? 'procedural' : 'off';
      built.layer.show(needed, sunny);
      if (!needed) return joined;
      if (distance !== drawnAt || endless !== loop) { // the street's road-relative origin (world-tour-scene.js)
        const point = trackPoint('tokyo', drawnAt = distance, loop = endless);
        built.layer.root.position.set(-point.x, -point.y, -point.z);
      }
      built.layer.stream(distance, quality, time, reducedMotion);
      return joined;
    },
    dispose(): void {
      if (!built) return;
      built.layer.detach();
      built.layer.root.removeFromParent();
      built.kit.traverse(child => {
        const mesh = child as Mesh<BufferGeometry, MeshStandardMaterial>;
        if (mesh.isMesh) { mesh.geometry.dispose(); mesh.material.dispose(); }
      });
      built = undefined; on = false; drawnAt = NaN;
      dataset.tokyoVendors = 'off';
    },
  };
}
