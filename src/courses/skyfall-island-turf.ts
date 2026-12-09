import { Color, Float32BufferAttribute, MathUtils, type BufferGeometry } from 'three';

const crown = new Color('#83a65a'), edge = new Color('#5d894d'), moss = new Color('#344f39');

/** Colour the top and underside of the existing shared turf cap. */
export function tintSkyfallTurf(geometry: BufferGeometry): void {
  const p = geometry.getAttribute('position');
  const rgb = new Float32Array(p.count*3);
  const color = new Color(), grass = new Color();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
    const depth=MathUtils.smoothstep(y,-.027,.033);
    const rim=MathUtils.smoothstep(Math.hypot(x,z),.2,1.03);
    const salt=.93+.085*Math.sin(Math.atan2(z,x)*4+.8)*rim;
    grass.copy(crown).lerp(edge,rim).multiplyScalar(salt);
    color.copy(moss).lerp(grass,depth);
    rgb.set([color.r,color.g,color.b],i*3);
  }
  geometry.setAttribute('color',new Float32BufferAttribute(rgb,3));
}

/** Short trailing foliage shares the existing turf geometry and opaque material.
 * It stays within the cap radius and below the cap even when the island scales. */
export function addSkyfallTurfVines(geometry:BufferGeometry):void {
  const pos=geometry.getAttribute('position'), tint=geometry.getAttribute('color');
  const xyz=Array.from(pos.array), rgb=Array.from(tint.array), uv=Array.from(geometry.attributes.uv.array);
  const faces=Array.from(geometry.index!.array);
  const leaf=[new Color('#537b3f'),new Color('#4b6c38'),new Color('#819454')];
  for(const [i,anchor] of [.44,1.27,2.51,3.38,4.63,5.68].entries()){
    for(let side=0;side<2;side++){
      const first=xyz.length/3;
      const theta=anchor+(side-.5)*.035, width=.008+((i*7+side)%5)*.002;
      const fall=1.02+((i*11+side*7)%7)*.26;
      const lean=(side?1:-1)*.016;
      const put=(angle:number,radius:number,y:number,color:Color)=>{
        xyz.push(Math.sin(angle)*radius,y,Math.cos(angle)*radius);
        rgb.push(color.r,color.g,color.b);uv.push(0,0);
      };
      put(theta-width,1.0,-.026,leaf[0]);
      put(theta+width,1.0,-.024,leaf[0]);
      put(theta+lean-width*.61,.983,-fall*.53,leaf[1]);
      put(theta+lean+width*.56,.988,-fall*.43,leaf[1]);
      put(theta+lean*1.42,.969,-fall,leaf[2]);
      faces.push(first,first+2,first+1,first+1,first+2,first+3,first+2,first+4,first+3);
    }
  }
  geometry.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new Float32BufferAttribute(rgb,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
}
