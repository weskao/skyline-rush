import * as THREE from 'three';
import { sampleVolcanicRoute } from './volcanic-crown.ts';

const FROM = 960, TO = 1680, BAY = 30;
const ground = new THREE.Color('#1b1b20'), basalt = new THREE.Color('#242027'), weathered = new THREE.Color('#362b2b');
const iron = new THREE.Color('#524849'), socket = new THREE.Color('#72605a');

export function hasVolcanicGallery(edgeId: string, from: number, to: number): boolean {
  return edgeId === 'ground-2' && from >= FROM && to <= TO;
}

/** One shoulder batch, including the original rendered slope. Nothing spans the driving
 * lanes: the rock pillars lean into an open ledge and the duct runs under the left eave. */
export function dressVolcanicGallery(
  shoulder: THREE.BufferGeometry, edgeId: string, from: number, to: number, side: number, half: number,
): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  const positions: number[] = [], colors: number[] = [];
  const box = new THREE.BoxGeometry(1, 1, 1);
  const duct = new THREE.CylinderGeometry(.5, .5, 1, 6, 1, true);
  const flange = new THREE.CylinderGeometry(.5, .5, 1, 6);
  const part = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0);
  const corner = new THREE.Vector3();
  function append(source: THREE.BufferGeometry, color: THREE.Color, transformed: boolean): void {
    const index = source.index!, coords = source.getAttribute('position');
    for (let i = 0; i < index.count; i++) {
      corner.fromBufferAttribute(coords, index.getX(i));
      if (transformed) corner.applyMatrix4(part.matrix);
      positions.push(corner.x, corner.y, corner.z);
      colors.push(color.r, color.g, color.b);
    }
  }
  const at = (s: number, shoulderOffset: number, height: number) => {
    const { point, right, up } = sampleVolcanicRoute(edgeId, s);
    return new THREE.Vector3(...point).addScaledVector(new THREE.Vector3(...right), side * (half + shoulderOffset))
      .addScaledVector(new THREE.Vector3(...up), height);
  };
  const fit = (mesh: THREE.BufferGeometry, a: THREE.Vector3, b: THREE.Vector3,
    width: number, depth: number, color: THREE.Color) => {
    part.position.addVectors(a, b).multiplyScalar(.5);
    part.scale.set(width, a.distanceTo(b), depth);
    part.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
    part.updateMatrix();
    append(mesh, color, true);
  };

  append(shoulder, ground, false);
  for (let s = from; s < to; s += BAY) {
    const rib = s + BAY / 2;
    fit(box, at(rib, 8.3, -5.1), at(rib, 5.2, 13), 3.4, 3,
      Math.round(rib / BAY) % 2 ? weathered : basalt);
    fit(box, at(s, 7, 12), at(s + BAY + .06, 7, 12), 4, 4, weathered);
    if (side < 0) {
      // Seams have collars at the supported centre of the bay; there is no extra steam pass.
      fit(duct, at(s - .04, 5, 8), at(s + BAY / 2, 5, 8), 1.24, 1.24, iron);
      fit(duct, at(rib, 5, 8), at(s + BAY + .04, 5, 8), 1.24, 1.24, iron);
      fit(flange, at(rib - .32, 5, 8), at(rib + .32, 5, 8), 1.60, 1.60, socket);
      fit(box, at(rib, 7, 6.7), at(rib, 5, 7.7), 1.3, .67, iron);
    }
  }

  [box, duct, flange, shoulder].forEach(g => g.dispose());
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}
