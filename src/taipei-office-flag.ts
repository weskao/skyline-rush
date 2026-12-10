import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2, type MeshStandardMaterial } from 'three';

const HOIST_X = .14, TOP_Y = 75.1, WIDTH = 6, HEIGHT = 4;
const WAVE = .48, FREQUENCY = 8.5;
export const OFFICE_FLAG_RATE = 2.45;

export function officeFlagBendBasis(u:number){
  const amount=WAVE*u*u, phase=u*FREQUENCY;
  return [amount*Math.sin(phase),-amount*Math.cos(phase)];
}

function flagPatch(vertices: readonly [number, number][], faces: readonly number[], layer=0) {
  const positions:number[]=[], uv:number[]=[], index:number[]=[];
  for (const side of [1,-1]) {
    for (const [u,v] of vertices) {
      positions.push(HOIST_X+u*WIDTH, TOP_Y-v*HEIGHT, officeFlagBendBasis(u)[0]!+layer*side);
      // Normal landmark UVs are 0–1. This range survives the shared landmark merge.
      uv.push(2+u,v);
    }
    const back = side===-1 ? vertices.length : 0;
    for(let i=0;i<faces.length;i+=3) {
      const a=faces[i]!,b=faces[i+1]!,c=faces[i+2]!;
      if(side===1) index.push(a,b,c);
      else index.push(back+a,back+c,back+b);
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();
  return g;
}

function rectangles(rects:readonly [number,number,number,number][]) {
  const vertices:[number,number][]=[], triangles:number[]=[];
  for(const [start,end,top,bottom] of rects){
    const segmentCount=Math.round((end-start)*4), first=vertices.length;
    for(let i=0;i<=segmentCount;i++){
      const u=start+(end-start)*i/segmentCount;
      vertices.push([u,top],[u,bottom]);
      if(i>0){const a=first+(i-1)*2; triangles.push(a,a+1,a+2,a+2,a+1,a+3);}
    }
  }
  return flagPatch(vertices,triangles);
}

function sunPatch(){
  const points:[number,number][]=[];
  for(let i=0;i<24;i++){
    const angle=i*Math.PI/12, radius=i%2===0?.093:.056;
    points.push([.25+Math.cos(angle)*radius*HEIGHT/WIDTH,.25-Math.sin(angle)*radius]);
  }
  // The narrow relief leaves the insignia legible on both sides during a bend.
  const triangles=ShapeUtils.triangulateShape(points.map(([x,y])=>new Vector2(x,-y)),[]).flat();
  return flagPatch(points,triangles,.036);
}

function polePatch(){
  const xyz:number[]=[], uv:number[]=[], index:number[]=[];
  const outline=[[-.14,-.14],[.14,-.14],[.14,.14],[-.14,.14]] as const;
  for(let i=0;i<outline.length;i++){
    const [a,b]=[outline[i]!,outline[(i+1)%outline.length]!], k=xyz.length/3;
    xyz.push(a[0],68.4,a[1],b[0],68.4,b[1],a[0],75.6,a[1],b[0],75.6,b[1]);
    uv.push(0,0,1,0,0,1,1,1);
    index.push(k,k+2,k+1,k+1,k+2,k+3);
  }
  const pole=new BufferGeometry();
  pole.setAttribute('position',new Float32BufferAttribute(xyz,3));
  pole.setAttribute('uv',new Float32BufferAttribute(uv,2));
  pole.setIndex(index);pole.computeVertexNormals();
  return pole;
}

/** Two-sided cloth, assembled in the office's existing brick, dark and trim draws. */
export const officeFlag = {
  pole:polePatch(),
  field:rectangles([[0,1,.5,1],[.5,1,0,.5]]),
  canton:rectangles([[0,.5,0,.5]]),
  sun:sunPatch(),
};

export function animateOfficeFlag(materials:MeshStandardMaterial[]){
  const time={value:0};
  for(const material of materials){
    material.customProgramCacheKey=()=> 'taipei-office-cloth-v1';
    material.onBeforeCompile=shader=>{
      shader.uniforms.officeFlagTime=time;
      shader.vertexShader='uniform float officeFlagTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        if (uv.x >= 2.0 && uv.x <= 3.0) {
          float flagU = uv.x - 2.0;
          float phase = flagU * ${FREQUENCY};
          transformed.z += ${WAVE} * flagU * flagU * (sin(phase - officeFlagTime * ${OFFICE_FLAG_RATE}) - sin(phase));
        }
      `);
    };
  }
  return time;
}
