import {
  BoxGeometry, BufferAttribute, Color, Group, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, type BufferGeometry, type Object3D,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { skipHiddenMatrixWork } from './scene-matrix-culling.ts';
import { tokyoLayout } from './tokyo-clearance.ts';
import { createTokyoPlacer } from './tokyo-placement.ts';
import { TOKYO_KOBAN_AT, tokyoFallbackShops, tokyoShopPlan } from './tokyo-shops-plan.ts';
import { tokyoLampGain } from './world-tour-lighting.ts';
import { REFLECT_LAYER } from './wet-reflection.ts';

const INK = '#e2e7ec', BLUE = '#314965';
const LAMP = 'Shop glow';

function tint(geometry: BufferGeometry, hex: string): BufferGeometry {
  const color = new Color(hex);
  const values = new Float32Array(geometry.attributes.position!.count * 3);
  for (let i = 0; i < values.length; i += 3) color.toArray(values, i);
  return geometry.setAttribute('color', new BufferAttribute(values, 3));
}

function batch(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return merged;
}

const box = (hex: string, width: number, height: number, depth: number, y: number, z = 0) =>
  tint(new BoxGeometry(width, height, depth).translate(0, y, z), hex);
const panel = (hex: string, width: number, height: number, x: number, y: number, z: number) =>
  tint(new PlaneGeometry(width, height).translate(x, y, z), hex);

function koban() {
  // Stroke sign for 交番. Planes keep the sign in the structural draw and require no texture or font.
  const strokes = [
    [-.21, .13, .19, .13], [-.03, .23, .03, .15], [-.08, .10, -.19, .01], [.06, .10, .18, .01],
    [-.12, .01, .19, -.21], [.12, .01, -.19, -.21],
    [.33, .17, .66, .22], [.32, .08, .68, .08], [.36, .15, .42, .08], [.63, .16, .58, .08],
    [.50, .20, .50, .02], [.50, .07, .31, -.04], [.50, .07, .69, -.04],
    [.36, -.06, .64, -.06], [.36, -.06, .36, -.21], [.64, -.06, .64, -.21],
    [.36, -.21, .64, -.21], [.36, -.135, .64, -.135], [.50, -.06, .50, -.21],
  ] as const;
  const sign = strokes.map(([ax, ay, bx, by]) =>
    tint(new PlaneGeometry(Math.hypot(bx - ax, by - ay), .029)
      .rotateZ(Math.atan2(by - ay, bx - ax)).translate((ax + bx) / 2 - 1.08, (ay + by) / 2 * .72 + 2.44, 1.92), INK));
  const body = [
    box('#5f5c57', 4.8, .16, 3.8, .08), box('#d3c9b9', 4.6, 2.66, 3.5, 1.49),
    box(BLUE, 5.1, .26, 4.2, 2.90, .16), box(BLUE, 4.52, .5, .21, 2.44, 1.81),
    panel(BLUE, 1.31, 2.12, 1.18, 1.26, 1.755), panel(BLUE, 2.35, 1.03, -.85, 1.50, 1.755), ...sign,
  ];
  const lights = [
    panel('#d8e4ef', 1.08, 1.79, 1.18, 1.32, 1.76), panel('#849aa2', 2.22, .89, -.85, 1.5, 1.76),
    panel('#ffbd79', .24, .16, 1.18, 2.44, 1.92),
  ];
  return { body, lights };
}

function storefront(konbini: boolean) {
  const trim = konbini ? '#236850' : '#583727';
  const body = [
    box(konbini ? '#a3a9a0' : '#685045', 5.5, 3.3, 4, 1.65),
    box('#2b313b', 5.8, .30, 4.4, 3.43),
    box(trim, 5.45, .32, .48, 2.78, 2.08),
  ];
  if (konbini) {
    body.push(panel('#33474a', 4.8, 1.94, 0, 1.23, 2.004));
    const lights = [
      panel('#b9ceca', 4.59, 1.78, 0, 1.23, 2.01),
      ...[-1.57, -.60].flatMap(x => [
        panel('#779da3', .86, 1.45, x, 1.13, 2.02),
        ...[.72, 1.08, 1.45].map(y => panel('#b1d0c3', .73, .06, x, y, 2.023)),
      ]),
    ];
    const glyphs = [
      [[0,1],[.3,1],[.3,.55],[0,.55],[0,.1],[.3,.1]],
      [[.48,1],[.48,.55],[.78,.55],[.78,1],[.78,.1]],
      [[.97,1],[.97,.1]], [[.97,.51],[1.25,.51],[1.25,.1]],
    ] as const;
    for (const lines of glyphs) for (let i = 1; i < lines.length; i++) {
      const [x1, y1] = lines[i - 1]!, [x2, y2] = lines[i]!;
      const dx = (x2 - x1) * .26, dy = (y2 - y1) * .20;
      lights.push(tint(new PlaneGeometry(Math.hypot(dx, dy), .022).rotateZ(Math.atan2(dy, dx))
        .translate(1.65 + (x1 + x2) * .13, 2.65 + (y1 + y2) * .10, 2.324), '#e8f3d9'));
    }
    return { body, lights };
  }
  body.push(panel('#422d28', 4.8, 1.58, 0, 1.43, 2.008));
  for (let i = -4; i <= 4; i++) body.push(panel('#816048', .11, 1.55, i * .49, 1.40, 2.014));
  const lights = [panel('#9e623a', 2.6, .94, .13, 1.40, 2.011)];
  return { body, lights };
}

function build() {
  const root = skipHiddenMatrixWork(new Group());
  root.name = 'Tokyo shop fallback';
  const body: BufferGeometry[] = [], lights: BufferGeometry[] = [];
  const place = createTokyoPlacer(), node = new Group();
  const structure = new MeshStandardMaterial({ name: 'Street structure', vertexColors: true, roughness: .82 });
  const steady = new MeshBasicMaterial({ name: LAMP, vertexColors: true });
  const konbiniGlow = steady.clone(), izakayaGlow = steady.clone();
  const meshes: Mesh[] = [];
  const add = (name: string, parts: BufferGeometry[], material: MeshBasicMaterial | MeshStandardMaterial) => {
    const mesh = new Mesh(batch(parts), material);
    mesh.name = name;
    if (material !== structure) mesh.layers.enable(REFLECT_LAYER);
    root.add(mesh); meshes.push(mesh);
    return mesh;
  };
  let breeze: Mesh | undefined;
  for (const plot of tokyoFallbackShops(tokyoShopPlan(tokyoLayout()))) {
    place(node, plot);
    const parts = plot.piece === 'shop_koban' ? koban() : storefront(plot.piece === 'shop_konbini');
    for (const part of parts.body) body.push(part.applyMatrix4(node.matrix));
    for (const part of parts.lights) part.applyMatrix4(node.matrix);
    if (plot.piece === 'shop_konbini') add('Konbini fallback glazing', parts.lights, konbiniGlow);
    else lights.push(...parts.lights);
    if (plot.piece === 'shop_izakaya') {
      breeze = add('Izakaya fallback lanterns and noren', [
        panel('#aa3026', .34, .46, -1.78, -.26, 0), panel('#aa3026', .34, .46, 1.78, -.26, 0),
        ...[-.56, -.18, .18, .56].map(x => panel('#84392c', .35, .41, x, -.22, 0)),
      ], izakayaGlow);
      breeze.matrix.copy(node.matrix).multiply(new Matrix4().makeTranslation(0, 2.49, 2.34));
      breeze.matrix.decompose(breeze.position, breeze.quaternion, breeze.scale);
    }
  }
  const rest = breeze?.rotation.x ?? 0;
  add('Fallback storefronts', body, structure);
  add('Steady storefront glow', lights, steady);
  return {
    root,
    light(gain: number, time: number): void {
      steady.color.setScalar(gain);
      izakayaGlow.color.setScalar(gain);
      konbiniGlow.color.setScalar(gain * (1 + Math.sin(time * 2.1) * .016 + Math.sin(time * 5.2) * .004));
      if (breeze) breeze.rotation.x = rest + Math.sin(time * 1.7) * .055;
    },
    dispose(): void {
      root.removeFromParent();
      for (const mesh of meshes) mesh.geometry.dispose();
      for (const material of [structure, steady, konbiniGlow, izakayaGlow]) material.dispose();
    },
  };
}

/** Three signed storefronts on the original plots when the shop GLB is unavailable. */
export function createTokyoShopFallback(parent: Object3D) {
  let built: ReturnType<typeof build> | undefined;
  let sunny = false, time = 0, gain = tokyoLampGain(LAMP, sunny);
  return {
    update(needed: boolean, distance: number, sceneTime = 0, reducedMotion = false): void {
      // Build before the grid shader warmup, then drop out once the last plot is behind the car.
      const visible = needed && distance < TOKYO_KOBAN_AT + 200;
      if (visible && !built) { built = build(); parent.add(built.root); }
      if (!built) return;
      built.root.visible = visible;
      if (!visible) return;
      time = reducedMotion ? 0 : sceneTime;
      built.light(gain, time);
    },
    light(daylit: boolean): void {
      if (sunny === daylit) return;
      sunny = daylit;
      gain = tokyoLampGain(LAMP, sunny);
      built?.light(gain, time);
    },
    dispose(): void {
      built?.dispose();
      built = undefined;
    },
  };
}
