import * as THREE from 'three';
import { frostbiteFrame } from './frostbite-race.ts';

const SITES = [
  { name:'crystal-sentinel-outpost', station:565, side:1, size:.75 },
  { name:'crystal-sentinels', station:1150, side:-1, size:1 },
  { name:'crystal-sentinel-upper', station:2490, side:-1, size:.83 },
];
const FORMS = [
  [0,26,24,4.6, 2.3], [16,34,18,4.2,-1.9], [-14,32,14,3.4,1.8],
  [32,29,10,2.5,-.8], [-27,23,5.6,3.7,1.1], [9,43,7.4,3.4,-1.5],
];
const FACETS = ['#44a6c9','#7ce5ef','#218bae','#4fc4e7','#277997'].map(c=>new THREE.Color(c));
const SNOW = new THREE.Color('#d6eff5');

export function buildFrostbiteSentinelRidges(height: (x:number,z:number)=>number): THREE.Group[] {
  const material=new THREE.MeshStandardMaterial({
    vertexColors:true, roughness:.32, metalness:.12, flatShading:true,
    emissive:'#11607a', emissiveIntensity:.18, envMapIntensity:1.05,
  });
  return SITES.map(({name,station,side,size},site)=>{
    const xyz:number[]=[], color:number[]=[], faces:number[]=[];
    const tint=new THREE.Color();
    for(const [i,[delta,offset,h,width,lean]] of FORMS.entries()){
      const {point:p,right,forward}=frostbiteFrame(station+delta);
      const centerX=p.x+offset*side*right[0], centerZ=p.z+offset*side*right[2];
      const bed=height(centerX,centerZ);
      const rings=[[0,1],[.24,1.08],[.71,.84],[1,.07]];
      const base=xyz.length/3;
      for(const [ring,[level,radius]] of rings.entries()) for(let face=0;face<5;face++){
        const angle=(face+site*.16+i*.31+ring*.058)*Math.PI*2/5;
        const taper=width*radius*size*(.87+.19*Math.sin(face*3.2+i));
        const cross=Math.cos(angle)*taper+level*lean;
        const along=Math.sin(angle)*taper+level*(i%3-1)*.85;
        const x=centerX+right[0]*cross+forward[0]*along;
        const z=centerZ+right[2]*cross+forward[2]*along;
        const y=ring===0 ? height(x,z)-1.35 : bed+level*h*size+Math.sin(face*4.2+i)*.66;
        xyz.push(x,y,z);
        tint.copy(FACETS[(face+i)%5]).lerp(SNOW,[.59,.12,0,.23][ring]);
        tint.toArray(color,color.length);
        if(ring>0){
          const a=base+(ring-1)*5+face,b=base+(ring-1)*5+(face+1)%5;
          faces.push(a,b,b+5,a,b+5,a+5);
        }
      }
      for(let t=1;t<4;t++)faces.push(base+15,base+15+t,base+16+t);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const root=new THREE.Group();
    root.name=name;
    root.add(new THREE.Mesh(geometry,material));
    return root;
  });
}
