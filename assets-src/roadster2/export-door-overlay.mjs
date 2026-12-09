// Run from any directory: node assets-src/roadster2/export-door-overlay.mjs /tmp/roadster-door-overlay.json
import {readFile,writeFile} from 'node:fs/promises';
import {parseGlb} from '../../scripts/assets/check-glb.mjs';
import {createRoadsterRoofFrame} from '../../src/roadster-roof-frame.ts';
import {createRoadsterSideDetails} from '../../src/roadster-side-details.ts';

const data=await readFile(new URL('../../public/models/roadster2/roadster2.glb',import.meta.url));
const {scene}=await parseGlb(data);
const glass=scene.getObjectByName('glass_canopy'),body=scene.getObjectByName('body');
const frame=createRoadsterRoofFrame(glass,body.material);
const lines=createRoadsterSideDetails(body,false,glass).children[0];
const mesh=({geometry:g})=>{
  const position=g.attributes.position;
  const verts=Array.from({length:position.count},(_,i)=>[position.getX(i),position.getY(i),position.getZ(i)].map(x=>+x.toFixed(7)));
  const faces=Array.from({length:(g.index?.count??position.count)/3},(_,i)=>[0,1,2].map(j=>g.index?.getX(i*3+j)??i*3+j));
  return {verts,faces};
};
await writeFile(process.argv[2],JSON.stringify({frame:mesh(frame),lines:mesh(lines)}));
