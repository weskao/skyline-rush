import { BoxGeometry, Color, Float32BufferAttribute, Mesh, type Material } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const stone = new Color('#adb19d'), wet = new Color('#565e55'), moss = new Color('#697d50');
// [width, height, depth, x, y, z]. The carved face and its inscriptions
// stay proud of the wall; the tall central core leads back into the stairs.
const BODY = [
  [57, 8, 31, 0, 24, -15], [48, 18, 26, 0, 35, -13],
  [36, 41, 18, 0, 61, -10.6], [30, 6, 20, -.8, 82, -12],
  [24, 4, 18, 1.4, 87, -12], [12, 21, 22, -22, 47, -14],
  [9, 14, 20, -23, 62, -15], [14, 27, 22, 21, 48, -14],
  [8, 10, 18, 22.5, 65, -15],
] as const;

/** Keep joints on the opaque wall itself; the face, stairs and pillars keep their own stone. */
function wetGuardianMasonry(material: Material) {
  const masonry = material.clone();
  const original = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  masonry.customProgramCacheKey = () => key + '|monsoon-guardian-masonry-v1';
  masonry.onBeforeCompile = function (shader, renderer) {
    original.call(this, shader, renderer);
    const varying = 'varying vec3 vGuardianStone; varying vec3 vGuardianNormal;\n';
    shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vGuardianStone = position;
      vGuardianNormal = normal;
    `);
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 stonePos = vGuardianStone;
      float across = abs(vGuardianNormal.z) >= abs(vGuardianNormal.x) ? stonePos.x : stonePos.z;
      float course = stonePos.y / 3.6 + .051 * sin(across * .83);
      vec2 cells = vec2(across / 7.7 + .5 * mod(floor(course), 2.), course);
      vec2 edge = abs(fract(cells + .5) - .5);
      vec2 guardianMortar = 1. - smoothstep(vec2(.014,.03), vec2(.046,.076) + fwidth(cells), edge);
      float front = 1. - smoothstep(.35,.72,abs(vGuardianNormal.y));
      float coarse = 1. - smoothstep(.15,.54,max(fwidth(cells.x),fwidth(cells.y)));
      float block = .5 + .5 * sin(floor(cells.x)*2.4 + floor(cells.y)*1.6);
      float seep = smoothstep(.12,.70,sin(across*.71 + .45*sin(stonePos.y*.48)));
      vec3 slate = mix(vec3(.91,1.02,.94),vec3(1.49,1.43,1.22),block);
      float recess = max(guardianMortar.x * .72, guardianMortar.y) * coarse;
      diffuseColor.rgb *= mix(vec3(1.),slate * (1. - .56*recess - .18*seep),front);
    `);
  };
  return masonry;
}

/** One reusable opaque draw behind the existing columns and carved face. */
export function buildMonsoonGuardianBacking(material: Material) {
  const tint = new Color();
  const pieces = BODY.map(([w,h,d,x,y,z],i)=>{
    const g = new BoxGeometry(w,h,d);
    const p = g.attributes.position, n = g.attributes.normal, rgb: number[] = [];
    for(let j=0;j<p.count;j++){
      const rx=p.getX(j), ry=p.getY(j), rz=p.getZ(j);
      const shoulder=ry>0?(.90+(i%3)*.031):1;
      p.setXYZ(j,rx*shoulder+x+(ry>0?Math.sin(i*1.49)*1.1:0),
        ry+y+(ry>0?Math.cos(i+rx*.1)*.54:0),rz*shoulder+z);
      const damp=.48+.18*Math.sin(i*1.53+j*2.7);
      tint.copy(stone).lerp(wet,damp).lerp(moss,n.getY(j)>.5?.47:.14).toArray(rgb,rgb.length);
    }
    g.setAttribute('color',new Float32BufferAttribute(rgb,3));
    g.computeVertexNormals();
    return g;
  });
  const geometry = mergeGeometries(pieces)!;
  for(const g of pieces)g.dispose();
  const mesh = new Mesh(geometry,wetGuardianMasonry(material));
  mesh.name = 'guardian fractured backing';
  mesh.receiveShadow = true;
  return mesh;
}
