import * as THREE from 'three';
import type { Mesh, BufferGeometry } from 'three';
import { extendGridStrip } from './grid-road-approach.ts';
import type { frostbiteFrame } from './courses/frostbite-race.ts';

interface PaintMesh { positions: number[]; indices: number[] }
export function extendFrostbiteStartGrid(road: Mesh, paintMesh: Mesh, paint: PaintMesh,
  {point,forward,right}: ReturnType<typeof frostbiteFrame>, geometry: (paint: PaintMesh) => BufferGeometry): void {
  extendGridStrip(road.geometry, 2, 6, 96, forward);
  const line = (a: number, b: number, left: number, rightEdge: number) => {
    const base = paint.positions.length / 3;
    for (const [s,x] of [[a,left],[a,rightEdge],[b,left],[b,rightEdge]] as const)
      paint.positions.push(point.x+s*forward[0]+x*right[0], point.y+s*forward[1]+.03,
        point.z+s*forward[2]+x*right[2]);
    paint.indices.push(base,base+1,base+2,base+1,base+3,base+2);
  };
  for(const edge of [-10.75,10.45])line(-96,0,edge,edge+.3);
  for(let s=-96;s<0;s+=12)for(const lane of [-5,0,5])line(s,s+4,lane-.12,lane+.12);
  paintMesh.geometry.dispose(); paintMesh.geometry=geometry(paint);
}

// Bake compacted blue ice and powder tones into the existing ribbon vertices.
// World-space sampling makes the colour on a shared chunk boundary identical.
export function tintFrozenRoad(road: THREE.BufferGeometry): THREE.BufferGeometry {
  const position = road.getAttribute('position'), colors = new Float32Array(position.count * 3);
  const compacted = new THREE.Color('#435c7d'), frosted = new THREE.Color('#789eae'), sample = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i);
    const ripple = .24 + .20 * Math.sin(x * .024 - z * .021) + .12 * Math.cos(x * .052 + z * .031);
    sample.copy(compacted).lerp(frosted, Math.max(0, ripple)).toArray(colors, i * 3);
  }
  road.setAttribute('color', new THREE.BufferAttribute(colors,3));
  return road;
}
