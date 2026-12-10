// Run from any directory: node assets-src/cars/roadster2/export-door-overlay.mjs /tmp/roadster-door-overlay.json
import {readFile,writeFile} from 'node:fs/promises';
import {stdin,stdout} from 'node:process';
import {BufferGeometry,Float32BufferAttribute,Mesh} from 'three';
import {parseGlb} from '../../../scripts/assets/check-glb.mjs';
import {canopySurface} from '../../../src/roadster-canopy-profile.js';
import {roadsterFront} from '../../../src/roadster-front-profile.js';
import {createRoadsterRoofFrame} from '../../../src/roadster-roof-frame.ts';
import {createRoadsterSideDetails} from '../../../src/roadster-side-details.ts';
import {MODEL_MANIFEST} from '../../../src/model-manifest.ts';

const mesh=({geometry:g})=>{
  const position=g.attributes.position;
  const verts=Array.from({length:position.count},(_,i)=>[position.getX(i),position.getY(i),position.getZ(i)].map(x=>+x.toFixed(7)));
  const faces=Array.from({length:(g.index?.count??position.count)/3},(_,i)=>[0,1,2].map(j=>g.index?.getX(i*3+j)??i*3+j));
  return {verts,faces};
};
if(process.argv[2]==='--canopy-frame'){
  // Fit the game rail profile directly to the editable Blender canopy.
  let input='';
  for await(const chunk of stdin)input+=chunk;
  const {verts,faces}=JSON.parse(input);
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(verts.flat(),3));
  geometry.setIndex(faces.flat());
  const glass=new Mesh(geometry);
  const frame=createRoadsterRoofFrame(glass,glass.material,true);
  if(!frame)throw new Error('Could not fit the painted frame to the Blender canopy');
  stdout.write(JSON.stringify(mesh(frame)));
}else if(process.argv[2]==='--exterior'){
  const canopy=new Mesh(canopySurface());
  const rails=createRoadsterRoofFrame(canopy,canopy.material,true);
  const front=Object.fromEntries(['upperLip','lowerLip','blade','fascia','intake','splitter']
    .map(name=>[name,mesh({geometry:roadsterFront[name]})]));
  stdout.write(JSON.stringify({canopy:mesh(canopy),rails:mesh(rails),front}));
}else{
  const data=await readFile(new URL(`../../../public/${MODEL_MANIFEST.roadster2.url}`,import.meta.url));
  const {scene}=await parseGlb(data);
  const glass=scene.getObjectByName('glass_canopy'),body=scene.getObjectByName('body');
  const frame=createRoadsterRoofFrame(glass,body.material);
  const lines=createRoadsterSideDetails(body,false,glass).children[0];
  await writeFile(process.argv[2],JSON.stringify({frame:mesh(frame),lines:mesh(lines)}));
}
