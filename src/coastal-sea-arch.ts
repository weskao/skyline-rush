import { BufferGeometry, Color, Float32BufferAttribute } from 'three';

// A connected arch of asymmetric stone rings, open through the middle.
const RINGS=[
  [-30,-6,8.5,10],[-28,4,8.2,9],[-26,13,7.8,8.8],[-22,22,7.7,9.2],[-16,30,7.4,8.2],
  [-7,35,7.1,7.3],[3,34.5,7.9,8.8],[12,32,7.5,9.3],[20,27,7,8.2],
  [26,20,8.2,9],[29,9,9.4,11],[33,-7,10.5,11.8],
] as const;
const EDGES=7;
const STONE=new Color('#6b716b'), WET=new Color('#444f4c');

export function coastalNaturalSeaArch():BufferGeometry{
  const points:number[]=[],indices:number[]=[],col:number[]=[];
  const tint=new Color();
  for(const [i,[px,py,r,depth]] of RINGS.entries()){
    const a=RINGS[Math.max(0,i-1)]!, b=RINGS[Math.min(RINGS.length-1,i+1)]!;
    const dx=b[0]-a[0],dy=b[1]-a[1],norm=Math.hypot(dx,dy),nx=-dy/norm,ny=dx/norm;
    const z=.58*Math.sin(i*.91);
    for(let j=0;j<EDGES;j++){
      const angle=j*Math.PI*2/EDGES, bulge=.9+.16*Math.sin(i*2.7+j*1.9)+.08*Math.cos(j*3+i);
      const q=r*bulge*Math.cos(angle), y=py+ny*q;
      points.push(px+nx*q,y,z+depth*Math.sin(angle)*bulge);
      const shade=.89+.13*Math.sin(j*1.6+i*1.3);
      tint.copy(WET).lerp(STONE,Math.min(1,Math.max(0,(y-.3)/15))).multiplyScalar(shade);
      col.push(tint.r,tint.g,tint.b);
      if(i>0){
        const p=(i-1)*EDGES+j,q=(i-1)*EDGES+(j+1)%EDGES;
        indices.push(p,q,p+EDGES,q,q+EDGES,p+EDGES);
      }
    }
  }
  const end=(RINGS.length-1)*EDGES;
  for(let i=1;i<EDGES-1;i++)indices.push(0,i+1,i,end,end+i,end+i+1);
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(points,3));
  g.setAttribute('color',new Float32BufferAttribute(col,3));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}
