// Adapter for Blender's missing KHR_texture_basisu/EXT_meshopt decoder. Originals remain untouched.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {crc32,deflateSync} from 'node:zlib';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
const compact=process.argv.includes('--compact');
let basis;
if(!compact){
 const wasm=resolve('public/basis');
 const source=await readFile(join(wasm,'basis_transcoder.js'),'utf-8');
 const BASIS=new Function('require','__dirname',source+';return BASIS;')(createRequire(import.meta.url),wasm);
 basis=await BASIS({wasmBinary:await readFile(join(wasm,'basis_transcoder.wasm'))});
 basis.initializeBasis();
}
await MeshoptDecoder.ready;
const layoutPath=process.argv[2], layout=JSON.parse(await readFile(layoutPath,'utf8'));
const section=process.argv[3];
await mkdir(section,{recursive:true});
const sha=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const word=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;};
function pngChunk(kind,data){
 const p=Buffer.concat([Buffer.from(kind),data]);
 return Buffer.concat([word(data.length),p,word(crc32(p))]);
}
function pngRGBA(width,height,data){
 const scan=Buffer.alloc((width*4+1)*height);
 const colors=Buffer.from(data.buffer,data.byteOffset,data.byteLength);
 for(let y=0;y<height;y++)colors.copy(scan,(width*4+1)*y+1,y*width*4,(y+1)*width*4);
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
  pngChunk('IHDR',Buffer.concat([word(width),word(height),Buffer.from([8,6,0,0,0])])),
  pngChunk('IDAT',deflateSync(scan,{level:4})),pngChunk('IEND',Buffer.alloc(0))]);
}
const padded=(bytes,n=0)=>Buffer.concat([bytes,Buffer.alloc((4-bytes.length%4)%4,n)]);
function encodeGLB(model,data){
 const json=padded(Buffer.from(JSON.stringify(model)),32), bin=padded(data);
 const h=Buffer.alloc(28);
 h.write('glTF');h.writeUInt32LE(2,4);h.writeUInt32LE(28+json.length+bin.length,8);
 h.writeUInt32LE(json.length,12);h.write('JSON',16);
 h.writeUInt32LE(bin.length,20);h.write('BIN\0',24);
 return Buffer.concat([h.subarray(0,20),json,h.subarray(20),bin]);
}
for(const [kit,path] of Object.entries(layout.kits)){
 const bytes=await readFile(path);assert.equal(sha(bytes),layout.assets[kit].glb);
 const length=bytes.readUInt32LE(12),json=JSON.parse(bytes.subarray(20,length+20));
 const bin=bytes.subarray(length+28);
 const payload=[];
 const put=(v,bytes)=>{
   v.buffer=0;v.byteOffset=payload.reduce((acc,v)=>acc+v.length,0);v.byteLength=bytes.length;
   payload.push(padded(bytes));
 };
 const imageViews=new Set(json.images.map(i=>i.bufferView));
 for(const [index,v] of json.bufferViews.entries()){
   const c=v.extensions?.EXT_meshopt_compression;
   if(!c)put(v,compact&&imageViews.has(index)?Buffer.alloc(4):bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength));
   else{
     assert.equal(c.buffer,0);
     const raw=Buffer.alloc(c.count*c.byteStride);
     MeshoptDecoder.decodeGltfBuffer(raw,c.count,c.byteStride,bin.subarray(c.byteOffset??0,(c.byteOffset??0)+c.byteLength),c.mode,c.filter??'NONE');
     assert.equal(raw.length,v.byteLength);put(v,raw);delete v.extensions.EXT_meshopt_compression;
     if(!Object.keys(v.extensions).length)delete v.extensions;
   }
 }
 // Blender's mesh.validate removes duplicate/degenerate index faces. Precompute exactly
 // what that means on the checked original source indices (not on imported Blender meshes).
 for(const node of json.nodes.filter(n=>n.mesh!=null&&n.name.endsWith('_lod0'))){
   let valid=0,duplicate=0,degenerate=0;
   for(const primitive of json.meshes[node.mesh].primitives){
     const acc=primitive.indices===undefined?null:json.accessors[primitive.indices];
     const bytes=acc?payload[acc.bufferView]:null,offset=acc?.byteOffset??0;
     const read=acc===null?i=>i:acc.componentType===5123?i=>bytes.readUInt16LE(offset+2*i):
       acc.componentType===5125?i=>bytes.readUInt32LE(offset+4*i):i=>bytes.readUInt8(offset+i);
     const count=acc?.count??json.accessors[primitive.attributes.POSITION].count;
     const faces=new Set();
     for(let i=0;i<count;i+=3){
       const a=read(i),b=read(i+1),c=read(i+2);
       if(a===b||b===c||c===a){degenerate++;continue;}
       const k=[a,b,c].sort((a,b)=>a-b).join(',');
       if(faces.has(k)){duplicate++;continue;}
       faces.add(k);valid++;
     }
   }
   const witness=layout.meshBounds[node.name];
   assert.equal(valid+duplicate+degenerate,witness.triangles,node.name);
   Object.assign(witness,{valid,duplicate,degenerate});
 }
 const textureSizes={};
 if(compact){
   const stripTextures=o=>{for(const [k,v] of Object.entries(o)){if(k.endsWith('Texture'))delete o[k];else if(v&&typeof v==='object')stripTextures(v);}};
   for(const m of json.materials)stripTextures(m);
   delete json.textures;delete json.images;delete json.samplers;
 }else for(const img of json.images){
   assert.equal(img.mimeType,'image/ktx2',img.name);
   const origin=json.bufferViews[img.bufferView];
   // The runtime images are the first buffer views, so the repacked view bytes are still unchanged here.
   const file=new basis.KTX2File(payload[img.bufferView].subarray(0,origin.byteLength));
   try{
     assert.ok(file.isValid()&&file.startTranscoding(),img.name);
     const w=file.getWidth(),h=file.getHeight();
     const data=new Uint8Array(file.getImageTranscodedSizeInBytes(0,0,0,13)); // RGBA32, lossless PNG holds the decoded texels.
     assert.ok(file.transcodeImage(data,0,0,0,13,0,-1,-1),img.name);
     assert.equal(data.length,w*h*4,img.name);
     const png=pngRGBA(w,h,data);
     img.bufferView=json.bufferViews.length;img.mimeType='image/png';
     const v={};json.bufferViews.push(v);put(v,png);
     textureSizes[img.name]=[w,h];
   }finally{file.close();file.delete();}
 }
 for(const tex of json.textures??[]){
   tex.source=tex.extensions.KHR_texture_basisu.source;delete tex.extensions.KHR_texture_basisu;
   if(!Object.keys(tex.extensions).length)delete tex.extensions;
 }
 for(const l of ['extensionsUsed','extensionsRequired']){
   json[l]=json[l].filter(x=>!['EXT_meshopt_compression','KHR_texture_basisu'].includes(x));
 }
 const data=Buffer.concat(payload);
 json.buffers=[{byteLength:data.length}];
 const name=resolve(section,'neon-'+kit+'.editable-import.glb');
 await writeFile(name,encodeGLB(json,data));
 layout.assets[kit].blenderImportSha=sha(await readFile(name));
 layout.assets[kit].blenderImportTextures=textureSizes;
 layout.mode=compact?'compact':'packed-preview';
 layout.kits[kit]=name;
 console.log(kit,textureSizes);
}
await writeFile(layoutPath,JSON.stringify(layout));
