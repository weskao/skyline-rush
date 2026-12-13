import * as THREE from 'three';

// Local to road-runout-bed: +X is the right shoulder and the road runs towards -Z.
const CROSS=[0,3.6,8.2,13.3,21.5,31] as const;
const INK=['#29242b','#3c2c2e','#4c3735','#553c37','#3e2930','#28212a'].map(c=>new THREE.Color(c));
const STEP=15, REACH=495;

/** Keep the existing embankment draw. Add a stepped crater shelf outside both rails. */
export function dressVolcanicFinishBank(bed: THREE.Mesh): void {
  const old=bed.geometry, material=bed.material;
  if (!(old instanceof THREE.BoxGeometry) || !(material instanceof THREE.MeshStandardMaterial)) return;
  const {width,height,depth:length}=old.parameters;
  const p=Array.from(old.attributes.position.array), uv=Array.from(old.attributes.uv.array);
  const idx=Array.from(old.index!.array), count=old.attributes.position.count, colors:number[]=[];
  const paint=new THREE.Color();
  for(let i=0;i<count;i++)material.color.toArray(colors,colors.length);
  const rows=Math.ceil(Math.min(REACH,length)/STEP), n=CROSS.length;
  for(const sign of [-1,1]){
    const first=p.length/3;
    for(let row=0;row<=rows;row++){
      const s=Math.min(length,row*STEP), z=length/2-s;
      const taper=THREE.MathUtils.smoothstep(s,5,72)*(1-THREE.MathUtils.smoothstep(s,365,REACH));
      const strata=.67+.35*Math.sin(s*.031+sign*.9)+.17*Math.sin(s*.086);
      const rise=taper*(sign<0?20.5:7.1)*strata;
      const profile=[0,-.85,rise*.36,rise,rise*.56,-height*.78];
      for(const [i,cross] of CROSS.entries()){
        // Keep the seam against the existing bed fixed and break the outer ledges.
        const r=cross*(1+.13*Math.sin(s*.054+i*.24+sign));
        const fracture = i===0 ? 0 : taper*(1.75*Math.sin(s*.19+i*.83)+.92*Math.cos(s*.27+sign*i));
        p.push(sign*(width*.5+r),height*.5+profile[i]!+fracture,z);
        uv.push(0,0);
        if(i===0)paint.copy(material.color);
        else paint.copy(INK[i]!).multiplyScalar(.87+.13*Math.cos(s*.038+i*1.3+sign));
        paint.toArray(colors,colors.length);
        if(i>0&&row>0){
          const d=first+row*n+i, a=d-n-1,b=d-n,c=d-1;
          if(sign<0)idx.push(a,c,b,b,c,d);
          else idx.push(a,b,c,b,d,c);
        }
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(idx);
  g.userData.finishBankStart=count;
  g.computeVertexNormals();
  bed.geometry=g;
  material.vertexColors=true;
  material.flatShading=true;
  material.color.set('#ffffff');
  old.dispose();
}
