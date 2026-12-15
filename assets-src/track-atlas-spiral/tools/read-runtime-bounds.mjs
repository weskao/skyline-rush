import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Box3 } from 'three';

/** Parse the exact GLB through the same meshopt decoder; strip textures only
 * from this throwaway parse since the query is geometric, not material QA. */
export async function spiralRuntimeBounds(raw,names){
  const n=raw.readUInt32LE(12), json=JSON.parse(raw.subarray(20,20+n));
  delete json.images;delete json.textures;delete json.samplers;
  for(const field of ['extensionsUsed','extensionsRequired'])
    if(json[field])json[field]=json[field].filter(name=>name!=='KHR_texture_basisu');
  for(const m of json.materials??[]){
    for(const key of ['normalTexture','occlusionTexture','emissiveTexture'])delete m[key];
    for(const key of ['baseColorTexture','metallicRoughnessTexture'])if(m.pbrMetallicRoughness)delete m.pbrMetallicRoughness[key];
  }
  const bytes=Buffer.from(JSON.stringify(json)),pad=(4-bytes.length%4)%4;
  const jsonChunk=Buffer.concat([bytes,Buffer.alloc(pad,32)]);
  const out=Buffer.concat([raw.subarray(0,20),jsonChunk,raw.subarray(20+n)]);
  out.writeUInt32LE(out.length,8);out.writeUInt32LE(jsonChunk.length,12);
  const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(out.buffer.slice(out.byteOffset,out.byteOffset+out.length),'');
  scene.updateMatrixWorld(true);
  return Object.fromEntries(names.map(name=>{
    const o=scene.getObjectByName(name),b=new Box3().setFromObject(o,true);
    if(!o?.isMesh||b.isEmpty())throw Error('Missing exact GLB hull for '+name);
    return [name,{min:b.min.toArray(),max:b.max.toArray()}];
  }));
}
