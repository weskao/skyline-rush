import { BufferGeometry, Float32BufferAttribute } from 'three';

export function useCanyonDistantMesa(id:string,preset:string,endless:boolean,quality:string) {
  return id==='canyon'&&preset==='track'&&!endless&&(quality==='medium'||quality==='high');
}

const outline=[[-.97,-.33],[-.61,-.79],[.68,-.62],[.98,.39],[-.52,.73]] as const;
const ledges=[[-.5,1,0],[.19,.82,.05],[.27,.78,.075],[.39,.61,.12]] as const;

/** Opaque, low-poly skyline silhouette for the 30 legacy mountain slots. */
export function createCanyonFarMesa() {
  const vertices:number[]=[], faces:number[]=[],n=outline.length;
  for(let r=0;r<ledges.length;r++){
    const [y,width,shift]=ledges[r]!;
    for(let i=0;i<n;i++){
      const [x,z]=outline[i]!;
      const fault=r===0?0:(r===3?.105:.038)*Math.sin(i*2.48+r*.78);
      vertices.push(x*width+shift,y+fault,z*width+shift*.26);
      if(r===0)continue;
      const a=(r-1)*n+i,b=(r-1)*n+(i+1)%n;
      faces.push(a,a+n,b,b,a+n,b+n);
    }
  }
  const cap=(ledges.length-1)*n;
  for(let i=1;i<n-1;i++)faces.push(cap,cap+i+1,cap+i);
  const shape=new BufferGeometry();
  shape.setAttribute('position',new Float32BufferAttribute(vertices,3));
  shape.setIndex(faces);shape.computeVertexNormals();shape.computeBoundingSphere();
  return shape;
}

export function canyonDistantMesas() {
  return Array.from({length:30},(_,i)=>{
    const slot=i%15,far=i>=15;
    const yaw=(slot+(far?.62:.09))*2*Math.PI/15 + .097*Math.sin(slot*3.19+Number(far)*.9);
    const rugged=.5+.5*Math.sin(slot*1.86+Number(far)*.79);
    const profile=.5+.5*Math.sin(slot*2.41+Number(far)*1.63);
    const radius=(far?1760:1010)+rugged*(far?231:241);
    const valley=slot%5===(far?4:2);
    const sy=((far?248:132)+profile*(far?171:131))*(valley?.40:1);
    // Independent width and height open irregular notches rather than one solid horizon band.
    return {x:Math.sin(yaw)*radius,y:sy*.5-(far?133:81),z:-Math.cos(yaw)*radius,
      sx:(far?254:157)+rugged*(far?148:123),sy,sz:far?265:179,yaw:-yaw};
  });
}

/** Broad, quiet sediment lines survive at distance without hard outlines or textures. */
export const CANYON_MESA_FOG_BEDDING = `
            float canyonBedHeight=4.2*vMountainCrest + .13*sin(vAuroraLakeFace.x*7.5+vAuroraLakeFace.y*1.7);
            float canyonMesaFootprint=fwidth(canyonBedHeight);
            float seam=(1.-smoothstep(.055,.17+canyonMesaFootprint,abs(fract(canyonBedHeight)-.5)));
            float canyonMesaBedding=seam*(1.-smoothstep(.12,.34,canyonMesaFootprint))*(1.-.68*canyonMesaHaze);
            gl_FragColor.rgb*=1.-.29*canyonMesaBedding;
            gl_FragColor.rgb+=vec3(.016,.008,.002)*(1.-canyonMesaHaze)*(1.-seam);
`;
