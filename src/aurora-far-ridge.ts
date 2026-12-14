import { BufferGeometry, Float32BufferAttribute, MathUtils } from 'three';

// Unit ridge profile fits the original distant-peak instances and deliberately breaks the single cone apex.
const SPINE=[
  [-1,-.5,.03],[-.75,-.065,-.10],[-.54,.29,.07],[-.31,.11,-.12],[-.085,.5,.12],
  [.15,.18,-.14],[.40,.35,.08],[.72,.075,-.025],[1,-.5,.03],
] as const;

export function createAuroraFarRidge(): BufferGeometry {
  const positions:number[]=[],faces:number[]=[],uv:number[]=[];
  for(let row=0;row<3;row++)for(const [x,crest,z] of SPINE){
    const side=row===1?z:row===0?.83:-.83;
    positions.push(x,row===1?crest:-.5,side);
    uv.push((x+1)/2,row/2);
  }
  const size=SPINE.length;
  for(let row=0;row<2;row++)for(let i=0;i<size-1;i++){
    const a=row*size+i,b=a+size;
    faces.push(a,a+1,b,a+1,b+1,b);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/** Fade the existing right-hand peaks into view on the black-ice lakeshore only. */
export function auroraLakeSnowmassStrength(curtains: number, metres: number): number {
  if (curtains <= 0 || !Number.isFinite(metres)) return 0;
  return MathUtils.smoothstep(metres,290,740) * (1 - MathUtils.smoothstep(metres,1120,1570));
}
