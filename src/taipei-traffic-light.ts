import { BufferAttribute, type BufferGeometry, type Group, type Material, Mesh, type MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Bake opaque static pieces once without changing their silhouette or obstacle geometry. */
function bakeTaipeiOpaqueProp(root:Group):BufferGeometry {
  const parts=root.children.map(node=>{
    const mesh=node as Mesh<BufferGeometry,MeshStandardMaterial>;
    mesh.updateMatrix();
    const part=mesh.geometry.clone().applyMatrix4(mesh.matrix);
    part.deleteAttribute('uv'); part.clearGroups();
    const count=part.getAttribute('position').count, tint=new Float32Array(count*3);
    for(let i=0;i<count;i++)mesh.material.color.toArray(tint,i*3);
    part.setAttribute('color',new BufferAttribute(tint,3));
    return part;
  });
  try{
    const combined=mergeGeometries(parts);
    if(!combined)throw Error('Opaque Taipei prop parts must share the same vertex fields');
    return combined;
  }finally{
    for(const part of parts)part.dispose();
  }
}


/** One static prop mesh per scenery kit; streamed instances retain only
 * their poses and the kit controls disposal of the shared buffer. */
function createTaipeiOpaquePropCache(name:string,material:()=>Material) {
  let geometry: BufferGeometry | undefined;
  return {
    append(group:Group, buildParts:(group:Group)=>void): void {
      if(!geometry){
        buildParts(group);
        geometry=bakeTaipeiOpaqueProp(group);
        group.clear();
      }
      const mesh=new Mesh(geometry,material());
      mesh.name=name;
      group.add(mesh);
    },
    dispose(): void {
      geometry?.dispose();
      geometry=undefined;
    },
  };
}


type Part = (g: Group, color: string, x: number, y: number, z: number, ...size: number[]) => unknown;

export function buildTaipeiBusShelter(g: Group, box: Part, post: Part, civic: boolean): void {
  const [uprights,roof,back,seat,map]=civic
    ? ['#51433b','#766351','#957861','#b6a084','#e6ca9c']
    : ['#48575d','#5d787b','#526a76','#a8bec0','#d1c5a2'];
  post(g,uprights,-4,4,0,.24,8);post(g,uprights,4,4,0,.24,8);
  box(g,roof,0,8.3,0,12,.6,6);box(g,back,0,3,-2.6,10,6,.5);
  box(g,seat,0,2,0,7,.8,2);box(g,map,-2.1,4.8,-2.95,3.5,1.2,.1);
}

export function createTaipeiStaticPropKit(material:()=>Material) {
  const signal=createTaipeiOpaquePropCache('Taipei baked traffic light',material);
  const shelter=createTaipeiOpaquePropCache('Taipei civic boulevard bus shelter',material);
  const scooter=createTaipeiOpaquePropCache('Taipei parked scooter',material);
  return {
    append(group:Group,kind:string,buildParts:(g:Group,civic?:boolean)=>void):boolean {
      if(kind==='traffic-light')signal.append(group,buildParts);
      else if(kind==='bus-stop')shelter.append(group,g=>buildParts(g,true));
      else if(kind==='scooter')scooter.append(group,g=>buildParts(g,true));
      else return false;
      return true;
    },
    dispose():void { signal.dispose(); shelter.dispose(); scooter.dispose(); },
  };
}
