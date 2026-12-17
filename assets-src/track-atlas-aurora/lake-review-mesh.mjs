import { MathUtils } from 'three';
import { makeAuroraIce } from '../../src/aurora-lakeshore-ice.ts';

const ice = makeAuroraIce();
const shore = [...new Set([...ice.auroraIceEdge.value, ...ice.auroraIceApronBend.value])].sort((a,b)=>b.y-a.y);
const near = shore[0].y, far = shore.at(-1).y;
export function auroraLakeShoreX(z) {
  if (z >= near) return shore[0].x;
  for (let i=1;i<shore.length;i++) {
    const [a,b]=[shore[i-1],shore[i]];
    if(z>=b.y){
      const t=(a.y-z)/(a.y-b.y);
      return a.x*(1-t)+b.x*t;
    }
  }
  return shore.at(-1).x;
}

const part = (name,stride=0) => ({ name,stride,xyz:[],color:[],faces:[] });
const point = (mesh,x,y,z,color) => {
  mesh.xyz.push(x,y,z);
  mesh.color.push(...color);
};
const quad = (mesh,a,b,c,d) => mesh.faces.push(a,b,c,b,d,c);
const tone = (rgb,k) => rgb.map(v=>v*k);

function ribbon(mesh, xs, zs, w, rgb) {
  const start=mesh.xyz.length/3;
  xs.forEach((x,i)=>{
    point(mesh,x-w,-5.93,zs[i],tone(rgb,.78));
    point(mesh,x+w,-5.93,zs[i],rgb);
    if(i>0)quad(mesh,start+(i-1)*2,start+(i-1)*2+1,start+i*2,start+i*2+1);
  });
}

/** Blender-only authoring surface. Nothing here is loaded by the game. */
export function createAuroraLakeReview() {
  const across=[0,.012,.028,.047,.079,.13,.23,.38,.57,.76,1];
  const rim=[0,.35,.70,1], rows=Math.ceil((near-far)/14);
  const plate=part('Static frozen lake plate',across.length);
  const apron=part('Frosted shoreline apron',rim.length);
  const cracks=part('Pressure faults and short branching fractures');
  for(let row=0;row<=rows;row++){
    const z=row===rows?far:near+(far-near)*row/rows;
    const width=65+1090*MathUtils.smoothstep(Math.min(near-z,z-far),0,245);
    const x0=auroraLakeShoreX(z);
    for(const [i,t] of across.entries()){
      const x=4+width*t, rip=.96+.12*Math.sin(z*.038+x*.091);
      const blue=[.023+x/width*.028,.074+x/width*.035,.12+x/width*.048];
      point(plate,x0+x,-6,z,tone(blue,rip));
      if(row&&i){
        const v=row*across.length+i;
        quad(plate,v-across.length-1,v-across.length,v-1,v);
      }
    }
    for(const [i,t] of rim.entries()){
      const width=22+4*Math.sin(z*.021)+2.2*Math.sin(z*.046);
      const frost=.78+.19*Math.sin(z*.044+t*2);
      point(apron,x0+3+width*t,-5.96,z,tone([.36-.24*t,.53-.31*t,.62-.30*t],frost));
      if(row&&i){
        const v=row*rim.length+i;
        quad(apron,v-rim.length-1,v-rim.length,v-1,v);
      }
    }
  }
  // Deterministic, unequal pressure faults: some turn inland or up-lake.
  const noise = n => {
    const raw=Math.sin(n*91.17+8.62)*19873.27;
    return raw-Math.floor(raw);
  };
  for(let i=0;i<33;i++){
    const centre=near-130-i*(near-far-260)/32+(noise(i+66)-.5)*35;
    const stride=4+11*noise(i+133), zSign=i%3===0?1:-1;
    const inward=i%5===2, base=inward?85+70*noise(i+216):24+97*noise(i+414);
    const acrossStep=inward?-6-5*noise(i+56):6+17*noise(i+36);
    const zs=Array.from({length:6},(_,j)=>centre+zSign*j*stride+3*(noise(i*11+j)-.5));
    const xs=zs.map((z,j)=>auroraLakeShoreX(z)+Math.max(13,base+j*acrossStep+9*(noise(i*9+j+32)-.5)));
    ribbon(cracks,xs,zs,.44+noise(i+45)*.7,[.36,.61,.74]);
    const split=1+i%3, branchZ=zs[split], branchX=xs[split], branchSign=i%2===0?1:-1;
    ribbon(cracks,[branchX,branchX+6+7*noise(i+2),branchX+12+14*noise(i+44)],
      [branchZ,branchZ+branchSign*(7+i%5),branchZ+branchSign*(13+i%10)],.35,[.29,.48,.60]);
  }
  return [plate,apron,cracks];
}
