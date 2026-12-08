import {
  BoxGeometry, BufferAttribute, Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, type BufferGeometry, type Object3D,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { skipHiddenMatrixWork } from './scene-matrix-culling.ts';
import { tokyoLayout } from './tokyo-clearance.ts';
import { createTokyoPlacer } from './tokyo-placement.ts';
import { TOKYO_KOBAN_AT, tokyoShopPlan } from './tokyo-shops-plan.ts';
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

function makeKoban() {
  const box = (hex: string, width: number, height: number, depth: number, y: number, z = 0) =>
    tint(new BoxGeometry(width, height, depth).translate(0, y, z), hex);
  const panel = (hex: string, width: number, height: number, x: number, y: number, z: number) =>
    tint(new PlaneGeometry(width, height).translate(x, y, z), hex);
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
  const body = new Mesh(batch([
    box('#5f5c57', 4.8, .16, 3.8, .08), box('#d3c9b9', 4.6, 2.66, 3.5, 1.49),
    box(BLUE, 5.1, .26, 4.2, 2.90, .16), box(BLUE, 4.52, .5, .21, 2.44, 1.81),
    panel(BLUE, 1.31, 2.12, 1.18, 1.26, 1.755), panel(BLUE, 2.35, 1.03, -.85, 1.50, 1.755), ...sign,
  ]), new MeshStandardMaterial({ vertexColors: true, roughness: .82 }));
  const lamp = new MeshBasicMaterial({ name: LAMP, vertexColors: true });
  const lights = new Mesh(batch([
    panel('#d8e4ef', 1.08, 1.79, 1.18, 1.32, 1.76), panel('#849aa2', 2.22, .89, -.85, 1.5, 1.76),
    panel('#ffbd79', .24, .16, 1.18, 2.44, 1.92),
  ]), lamp);
  lights.layers.enable(REFLECT_LAYER);
  const root = skipHiddenMatrixWork(new Group());
  root.name = 'Tokyo Koban fallback';
  root.add(body, lights);
  return { root, lamp, dispose() {
    root.removeFromParent();
    body.geometry.dispose(); body.material.dispose();
    lights.geometry.dispose(); lights.material.dispose();
  } };
}

/** The authored Koban plot when the shop GLB is unavailable. Two shared-shader draws, built on demand. */
export function createTokyoKobanFallback(parent: Object3D) {
  let built: ReturnType<typeof makeKoban> | undefined;
  let sunny = false;
  return {
    update(needed: boolean, distance: number): void {
      // The plot is already in viewable range at the start of Tokyo. Prepare its materials before GO.
      const visible = needed && distance < TOKYO_KOBAN_AT + 200;
      if (visible && !built) {
        const plot = tokyoShopPlan(tokyoLayout()).find(shop => shop.piece === 'shop_koban');
        if (!plot) return;
        built = makeKoban();
        createTokyoPlacer()(built.root, plot);
        built.lamp.color.setScalar(tokyoLampGain(LAMP, sunny));
        parent.add(built.root);
      }
      if (built) built.root.visible = visible;
    },
    light(daylit: boolean): void {
      if (sunny === daylit) return;
      sunny = daylit;
      built?.lamp.color.setScalar(tokyoLampGain(LAMP, sunny));
    },
    dispose(): void {
      built?.dispose();
      built = undefined;
    },
  };
}
