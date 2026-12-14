// Lossless mesh compression for our static, texture-free Blender atlas kits.
// Use the glTF Transform CLI's own pinned SDK; no additional runtime dependency.
import { createRequire } from 'node:module';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const require = createRequire(import.meta.url);
const fromCli = createRequire(require.resolve('@gltf-transform/cli'));
const { NodeIO, Logger, Verbosity, VertexLayout } = fromCli('@gltf-transform/core');
const { EXTMeshoptCompression } = fromCli('@gltf-transform/extensions');
const { reorder } = fromCli('@gltf-transform/functions');
const { MeshoptEncoder, MeshoptDecoder } = await import(pathToFileURL(fromCli.resolve('meshoptimizer')).href);
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().setVertexLayout(VertexLayout.SEPARATE)
  .setLogger(new Logger(Verbosity.ERROR))
  .registerExtensions([EXTMeshoptCompression])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

function modelFingerprint(document) {
  return JSON.stringify(document.getRoot().listScenes().map(scene=>scene.listChildren().map(node=>[
    node.getName(),node.getTranslation(),node.getRotation(),node.getScale(),
    node.getMesh().listPrimitives().map(primitive=>{
      const attrs=primitive.listSemantics().sort().map(key=>[key,primitive.getAttribute(key)]);
      const vertices=[];
      for(let n=0;n<attrs[0][1].getCount();n++){
        vertices.push(attrs.map(([,attr])=>{
          const a=attr.getArray(), count=attr.getElementSize()*a.BYTES_PER_ELEMENT;
          return Buffer.from(a.buffer,a.byteOffset+n*count,count).toString('base64');
        }).join(':'));
      }
      const index=primitive.getIndices().getArray(), faces=[];
      for(let i=0;i<index.length;i+=3){
        const [a,b,c]=[vertices[index[i]],vertices[index[i+1]],vertices[index[i+2]]];
        // Meshopt may rotate a triangle's three indices; do not allow reversed winding.
        faces.push([a+'/'+b+'/'+c,b+'/'+c+'/'+a,c+'/'+a+'/'+b].sort()[0]);
      }
      const m=primitive.getMaterial();
      return [primitive.getMode(),attrs.map(([key,a])=>[key,a.getType(),a.getComponentType(),a.getNormalized()]),
        m.getName(),m.getBaseColorFactor(),m.getEmissiveFactor(),m.getMetallicFactor(),m.getRoughnessFactor(),
        m.getAlphaMode(),m.getAlphaCutoff(),m.getDoubleSided(),faces.sort()];
    }),
  ])));
}

export async function optimizeAtlasGlb(input) {
  const original=Buffer.from(input);
  const json=JSON.parse(original.toString('utf8',20,20+original.readUInt32LE(12)));
  if(json.extensionsRequired?.includes('EXT_meshopt_compression'))return {bytes:input,method:'already-packed'};
  // Keep other formats untouched, especially any shader or texture extension we do not preserve.
  if(json.extensionsUsed?.length || json.images?.length)return {bytes:input,method:'original'};
  const containsOnlyKits=json.scenes.length===1&&json.scenes[0].nodes.every(i=>{
    const node=json.nodes[i];
    return !node.children?.length&&json.meshes[node.mesh]?.primitives.every(p=>p.indices!==undefined&&(p.mode??4)===4);
  });
  if(!containsOnlyKits)return {bytes:input,method:'original'};
  const baseline=modelFingerprint(await io.readBinary(input)), baselineGzip=gzipSync(input).length;
  let selected={bytes:input,method:'original',gzip:baselineGzip};
  for(const method of ['same-order','reordered']){
    const doc=await io.readBinary(input);
    if(method==='reordered')await doc.transform(reorder({encoder:MeshoptEncoder,target:'size'}));
    // Enable the lossless codec only. Unlike the CLI meshopt transform, we do not quantize attributes.
    doc.createExtension(EXTMeshoptCompression).setRequired(true);
    const bytes=await io.writeBinary(doc), gzip=gzipSync(bytes).length;
    if(bytes.length>=Math.min(selected.bytes.length,input.length*.8)||gzip>=baselineGzip)continue;
    if(modelFingerprint(await io.readBinary(bytes))!==baseline)throw Error('Meshopt altered an oriented face or material');
    selected={bytes,method,gzip,exact:true};
  }
  return selected;
}

async function main(){
  const root=new URL('../public/models/',import.meta.url);
  const all=(await readdir(root)).filter(x=>x.startsWith('track-atlas-'));
  const names=process.argv.slice(2).filter(x=>x!=='--write');
  const ids=names.length?names.map(x=>x.startsWith('track-atlas-')?x:'track-atlas-'+x):all;
  for(const id of ids){
    if(!all.includes(id))throw Error('Unknown atlas kit: '+id);
    const url=new URL(id+'/'+id+'.glb',root), data=await readFile(url), out=await optimizeAtlasGlb(data);
    if(process.argv.includes('--write')&&out.exact)await writeFile(url,out.bytes);
    console.log(id,out.method,`${data.length} → ${out.bytes.length} bytes`,
      `gzip ${gzipSync(data).length} → ${out.gzip??gzipSync(data).length}`);
  }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
