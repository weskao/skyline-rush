import * as THREE from 'three';
import { sampleSkyfallRoad } from './skyfall-archipelago.ts';
import type { SkyfallKitNode, SkyfallKitPiece } from './skyfall-kit.ts';

const EDGE = 'midway-one', SIDE = 16.45;
const LENGTH = 310;
const SPAN_STARTS = [510, 875] as const;

export const createSkyfallBridgeMaterial = () => new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: .72, metalness: .25,
});

// Both straight crossings fit into individual streamed chunks. The same
// scenery kit follows the existing road frame, with no deck or physics mesh.
export function addSkyfallCableBridge(group: THREE.Group, edgeId: string,
  start: number, end: number, material: THREE.MeshStandardMaterial, withKit = false): void {
  if (edgeId !== EDGE) return;
  const from = SPAN_STARTS.find(s => start <= s && s+LENGTH <= end);
  if (from === undefined) return;
  const to = from+LENGTH;
  const at = (s: number, lateral: number, height: number) => {
    const { point, right, up } = sampleSkyfallRoad(edgeId, s);
    return new THREE.Vector3(point.x, point.y, point.z)
      .addScaledVector(new THREE.Vector3(...right), lateral)
      .addScaledVector(new THREE.Vector3(...up), height);
  };
  const box = new THREE.BoxGeometry(1, 1, 1);
  const corners = box.getAttribute('position'), indices = box.index!;
  const position: number[] = [], colors: number[] = [], triangles: number[] = [], pieces: SkyfallKitPiece[] = [];
  let bakeMesh = true;
  const makeMesh = () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(triangles);
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, material);
  };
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
    if (!bakeMesh) return;
    const start = position.length / 3;
    for (let i = 0; i < corners.count; i++) {
      corner.fromBufferAttribute(corners, i).applyMatrix4(beam.matrix);
      position.push(corner.x, corner.y, corner.z);
      colors.push(color.r, color.g, color.b);
    }
    for (let i = 0; i < indices.count; i++) triangles.push(start + indices.getX(i));
  };

  // Reflective bridge fittings are baked into the existing opaque mesh.
  // Vertical bounds and lateral offset apply to every station in both spans.
  const rail = new THREE.Color(0x9aa9ab), channel = new THREE.Color(0x52656d);
  const plate = new THREE.Color(0x62d4e0), lamp = new THREE.Color(0xe8c07a);
  for (const sign of [-1, 1]) {
    const lateral = sign*15.48;
    for (let s=from; s<to; s+=20) {
      const a=Math.max(from,s-.06), b=Math.min(s+20+.06,to);
      add(at(a,lateral,1.23),at(b,lateral,1.23),.25,.26,rail);
      add(at(a,lateral,.56),at(b,lateral,.56),.25,.27,channel);
    }
    for (let s=from+19; s<to-16; s+=34) {
      add(at(s,lateral,-.42),at(s,lateral,1.19),.24,.25,rail);
      const facing=lateral-sign*.15;
      add(at(s+1.5,facing,.56),at(s+4.8,facing,.56),.10,.16,plate);
    }
    // Deck lighting halfway between rail posts: an opaque mast, a short arm
    // that stops outside the deck lanes, a housing and a warm lens. No light source.
    for (const station of [36, 104, 172, 240]) {
      const s=from+station;
      add(at(s,lateral,1.23),at(s,lateral,6.1),.18,.18,rail);
      add(at(s,lateral,5.98),at(s,lateral-sign*.9,5.98),.12,.12,rail);
      add(at(s,lateral-sign*.78,5.84),at(s,lateral-sign*1.12,5.84),.34,.62,channel);
      add(at(s,lateral-sign*.8,5.62),at(s,lateral-sign*1.1,5.62),.08,.5,lamp);
    }
  }

  if (withKit) {
    group.add(makeMesh());
    // A world with a ready kit only needs transforms for the hidden structural
    // proxy. A world without it bakes the full procedural fallback below.
    bakeMesh = false;
  }
  pieces.length = 0;
  for (const side of [-SIDE, SIDE]) {
    // Follow curvature in short joined lengths; these girders sit below the deck.
    for (let s = from; s < to; s += 20) {
      add(at(s - .06, side, -1.35), at(Math.min(s + 20, to) + .06, side, -1.35), 1.05, 1.48, steel);
    }
    for (const station of [85, 225]) {
      const p = from+station;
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
  for (const station of [21, 53, 85, 121, 155, 189, 225, 261, 289]) {
    const s = from+station;
    add(at(s, -SIDE, -1.49), at(s, SIDE, -1.49), 1.44, 1.07, steel);
  }
  box.dispose();
  const kit = withKit ? new THREE.Object3D() : makeMesh();
  kit.name = 'Skyfall cable-stayed deck structure';
  kit.userData.kitPieces = pieces;
  group.add(kit);
}
