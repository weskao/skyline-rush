import * as THREE from 'three';
import { sampleMonsoonRoute, type MonsoonEdgeId } from './monsoon-ruins.ts';

export function roadMesh(from: number, to: number, edgeId: MonsoonEdgeId,
  width: number, material: THREE.Material, lift: number | ((distance: number) => number) = .07, lateralOffset = 0, wetUV = false): THREE.Mesh {
  const steps = Math.ceil((to - from) / 7), positions: number[] = [], indices: number[] = [], uvs: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const s = from + (to - from) * i / steps;
    const { point, right } = sampleMonsoonRoute(edgeId, s);
    for (const side of [-1, 1]) {
      positions.push(point[0] + right[0] * (lateralOffset + side * width / 2),
        point[1] + (typeof lift === 'number' ? lift : lift(s)), point[2] + right[2] * (lateralOffset + side * width / 2));
      if (wetUV) uvs.push((side + 1) / 2, s);
    }
    if (i < steps) {
      const j = i * 2;
      indices.push(j, j + 2, j + 1, j + 1, j + 2, j + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (wetUV) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const road = new THREE.Mesh(geometry, material);
  road.name = edgeId === 'ground' ? 'monsoon-course-mud-road' : 'monsoon-course-' + edgeId;
  road.receiveShadow = true;
  return road;
}
