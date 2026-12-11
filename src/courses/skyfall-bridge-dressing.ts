import * as THREE from 'three';
import { sampleSkyfallRoad } from './skyfall-archipelago.ts';
import type { SkyfallKitNode, SkyfallKitPiece } from './skyfall-kit.ts';

const EDGE = 'midway-one', FROM = 510, TO = 820, SIDE = 16.45;

// One reference-led straight crossing around km 5.7. The kit is mounted to the
// existing road frame but remains scenery only, with no deck or physics mesh.
export function addSkyfallCableBridge(group: THREE.Group, edgeId: string,
  start: number, end: number): void {
  if (edgeId !== EDGE || FROM < start || TO > end) return;
  const at = (s: number, lateral: number, height: number) => {
    const { point, right, up } = sampleSkyfallRoad(edgeId, s);
    return new THREE.Vector3(point.x, point.y, point.z)
      .addScaledVector(new THREE.Vector3(...right), lateral)
      .addScaledVector(new THREE.Vector3(...up), height);
  };
  const box = new THREE.BoxGeometry(1, 1, 1);
  const corners = box.getAttribute('position'), indices = box.index!;
  const position: number[] = [], colors: number[] = [], triangles: number[] = [], pieces: SkyfallKitPiece[] = [];
  const unitY = new THREE.Vector3(0, 1, 0), corner = new THREE.Vector3();
  const beam = new THREE.Object3D();
  const steel = new THREE.Color(0x687d88), cable = new THREE.Color(0x354a54);
  const pylon = new THREE.Color(0xa1aca9), socket = new THREE.Color(0xc6b181);
  const add = (a: THREE.Vector3, b: THREE.Vector3, width: number, depth: number, color: THREE.Color, node: SkyfallKitNode = 'bridge_beam') => {
    beam.position.addVectors(a, b).multiplyScalar(.5);
    beam.scale.set(width, a.distanceTo(b), depth);
    beam.quaternion.setFromUnitVectors(unitY, b.clone().sub(a).normalize());
    beam.updateMatrix();
    pieces.push({ node, matrix: beam.matrix.clone() }); // the Medium/High kit draws its node here (skyfall-kit.ts)
    const start = position.length / 3;
    for (let i = 0; i < corners.count; i++) {
      corner.fromBufferAttribute(corners, i).applyMatrix4(beam.matrix);
      position.push(corner.x, corner.y, corner.z);
      colors.push(color.r, color.g, color.b);
    }
    for (let i = 0; i < indices.count; i++) triangles.push(start + indices.getX(i));
  };

  for (const side of [-SIDE, SIDE]) {
    // Follow curvature in short joined lengths; these girders sit below the deck.
    for (let s = FROM; s < TO; s += 20) {
      add(at(s - .06, side, -1.35), at(Math.min(s + 20, TO) + .06, side, -1.35), 1.05, 1.48, steel);
    }
    for (const p of [595, 735]) {
      add(at(p, side, -2.15), at(p, side, 25), 2.12, 2.06, pylon, 'bridge_pylon');
      add(at(p, side, -2.25), at(p, side, -.34), 2.5, 2.4, steel);
      for (const offset of [-64, -36, 36, 64]) {
        const anchor = p + offset, crown = Math.abs(offset) === 64 ? 23 : 20;
        add(at(anchor, side, -1.15), at(anchor, side, .77), 1.26, 1.42, socket, 'bridge_socket');
        add(at(p, side, crown), at(anchor, side, .62), .26, .26, cable, 'bridge_cable');
      }
    }
  }
  // Cross-bracing ties the edge girders back into the existing underside.
  for (const s of [531, 563, 595, 631, 665, 699, 735, 771, 799]) {
    add(at(s, -SIDE, -1.49), at(s, SIDE, -1.49), 1.44, 1.07, steel);
  }
  box.dispose();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  const kit = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .72, metalness: .25,
  }));
  kit.name = 'Skyfall cable-stayed deck structure';
  kit.userData.kitPieces = pieces;
  group.add(kit);
}
