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
