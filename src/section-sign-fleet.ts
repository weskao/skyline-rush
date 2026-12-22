import { Group, Mesh, PlaneGeometry, type Scene, type Material } from 'three';
import { block, material } from './car-model.js';

/** Allocate a visual section sign; the world swaps label materials as sections pass. */
export function createSectionSign(scene: Scene, initialMaterial: Material) {
  const group = new Group();
  block(group, material('#637282'), 0, 2.125, 0, .2, 4.25, .2); // stops under the panel: both faces stay readable
  const panel = new Mesh(new PlaneGeometry(8, 1.5), initialMaterial);
  panel.position.y = 5;
  group.add(panel);
  scene.add(group);
  return { group, panel };
}
