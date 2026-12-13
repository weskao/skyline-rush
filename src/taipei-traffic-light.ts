import { BufferAttribute, type BufferGeometry, type Group, type Material, Mesh, type MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type PropPart=Mesh<BufferGeometry,MeshStandardMaterial>;

/** Bake opaque static pieces once without changing their silhouette or obstacle geometry. */
function bakeTaipeiOpaqueProp(meshes:PropPart[],vertexTint:boolean):BufferGeometry {
  const parts=meshes.map(mesh=>{
    mesh.updateMatrix();
    const part=mesh.geometry.clone().applyMatrix4(mesh.matrix);
    part.deleteAttribute('uv'); part.clearGroups();
    if(vertexTint){
      const count=part.getAttribute('position').count, tint=new Float32Array(count*3);
      for(let i=0;i<count;i++)mesh.material.color.toArray(tint,i*3);
      part.setAttribute('color',new BufferAttribute(tint,3));
    }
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


/** Share the opaque palette and retain a separate batch per emissive material. */
function createTaipeiOpaquePropCache(name:string,material:()=>Material) {
  let batches:{geometry:BufferGeometry;material:Material}[]|undefined;
  return {
    append(group:Group, buildParts:(group:Group)=>void): void {
      if(!batches){
        buildParts(group);
        const shells:PropPart[]=[], lamps=new Map<MeshStandardMaterial,PropPart[]>();
        for(const part of group.children as PropPart[]){
          const coat=part.material;
          if(coat.emissiveIntensity>0&&(coat.emissive.r||coat.emissive.g||coat.emissive.b)){
            const list=lamps.get(coat);
            if(list)list.push(part);else lamps.set(coat,[part]);
          }else shells.push(part);
        }
        batches=[];
        if(shells.length)batches.push({geometry:bakeTaipeiOpaqueProp(shells,true),material:material()});
        for(const [coat,pieces] of lamps) batches.push({geometry:bakeTaipeiOpaqueProp(pieces,false),material:coat});
        group.clear();
      }
      for(const [i,{geometry,material:coat}] of batches.entries()){
        const mesh=new Mesh(geometry,coat);
        mesh.name=i===0?name:name+' windows';
        group.add(mesh);
      }
    },
    dispose(): void {
      for(const batch of batches??[])batch.geometry.dispose();
      batches=undefined;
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
  // The façade uses the warmed heritage vertex-color program; the windows
  // retain the program and warm glow of the original pane material.
  const arcade=createTaipeiOpaquePropCache('Taipei opaque arcade frontage',material);
  const shop=createTaipeiOpaquePropCache('Taipei opaque shop frontage',material);
  return {
    append(group:Group,kind:string,buildParts:(g:Group,civic?:boolean)=>void):boolean {
      if(kind==='traffic-light')signal.append(group,buildParts);
      else if(kind==='bus-stop')shelter.append(group,g=>buildParts(g,true));
      else if(kind==='scooter')scooter.append(group,g=>buildParts(g,true));
      else if(kind==='arcade')arcade.append(group,buildParts);
      else if(kind==='shop')shop.append(group,buildParts);
      else return false;
      return true;
    },
    dispose():void { signal.dispose(); shelter.dispose(); scooter.dispose(); arcade.dispose(); shop.dispose(); },
  };
}
