import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const SIDES = 12;
const ROOF_Y = 36;

function addAnnulus(parts: THREE.BufferGeometry[], inner: number, outer: number, y: number, thickness: number) {
  const inside = new THREE.CylinderGeometry(inner, inner, thickness, SIDES, 1, true);
  const outside = new THREE.CylinderGeometry(outer, outer, thickness, SIDES, 1, true);
  // The underside of the handrail and the inward-facing wall can both be seen from below.
  const normals = inside.attributes.normal, indices = inside.index!;
  for(let i = 0; i < normals.count; i++) {
    normals.setXYZ(i, -normals.getX(i), -normals.getY(i), -normals.getZ(i));
  }
  for(let i = 0; i < indices.count; i+=3) {
    const b = indices.getX(i+1);
    indices.setX(i+1, indices.getX(i+2));
    indices.setX(i+2,b);
  }
  const top = new THREE.RingGeometry(inner, outer, SIDES).rotateX(-Math.PI/2);
  const bottom = new THREE.RingGeometry(inner, outer, SIDES).rotateX(Math.PI/2);
  parts.push(inside.translate(0,y-ROOF_Y,0),outside.translate(0,y-ROOF_Y,0),
    top.translate(0,y-ROOF_Y+thickness/2,0),bottom.translate(0,y-ROOF_Y-thickness/2,0));
}

function mergeGallery(roof: THREE.BufferGeometry, base: THREE.Color) {
  const parts = [roof.clone()];
  addAnnulus(parts, 1.94, 3.25, 27.49, .15);
  addAnnulus(parts, 3.10, 3.20, 28.54, .12);
  for(let i = 0; i < SIDES; i++) {
    const angle = i/SIDES*Math.PI*2;
    parts.push(new THREE.BoxGeometry(.105, 1.03, .105)
      .translate(3.14*Math.cos(angle),27.99-ROOF_Y,3.14*Math.sin(angle)));
  }
  const graphite = new THREE.Color('#4b504b');
  const tint = [graphite.r/base.r, graphite.g/base.g, graphite.b/base.b];
  for(const [i, part] of parts.entries()){
    const colors = new Float32Array(part.attributes.position.count*3);
    if(i===0) colors.fill(1);
    else for(let c = 0; c < colors.length; c+=3) colors.set(tint,c);
    part.setAttribute('color',new THREE.BufferAttribute(colors,3));
  }
  const merged = mergeGeometries(parts)!;
  for(const part of parts)part.dispose();
  return merged;
}

// Lazily add the original lantern's maintenance balcony in the existing crown draw.
export function attachHarborBeaconGallery(crown: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>) {
  const stock = crown.geometry;
  let detailed: THREE.BufferGeometry|undefined;
  return {
    setDetailed(enabled: boolean): void {
      if(crown.material.vertexColors===enabled)return;
      crown.geometry = enabled ? (detailed ??= mergeGallery(stock,crown.material.color)) : stock;
      crown.material.vertexColors = enabled;
      crown.material.needsUpdate = true;
    },
    disposeDetachedGeometry(): void {
      if (crown.geometry!==stock) stock.dispose();
      else detailed?.dispose();
    },
  };
}
