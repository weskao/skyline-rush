import { addSkyfallCascadeCliff } from './skyfall-cascade-cliff.ts';
import * as THREE from 'three';
import { createScenicWaterfall } from '../scenic-flame.ts';
import { getSkyfallEdgeLength, sampleSkyfallRoad } from './skyfall-archipelago.ts';

const FALLS = [
  ['approach',.80,92,24,24,169],
  ['b-ground',.85,102,30,26,188],
  ['descent',.64,94,32,36,212],
] as const;
// The entry rock face is on the left, before the first cable-deck approach.
const ENTRY_FALL = ['approach',.102,-76,25,12,89] as const;
// The left bank spans the backdrop of both straight cable-deck crossings.
const BRIDGE_BACKDROP = ['midway-one',1300,-240,148,152,300] as const;
const FRACTIONS = [0,.045,.13,.27,.47,.71,1];
// The front of the nine-facet descent lip varies by ribbon. Seat its crest and
// first falling row on that face, then keep the native third row and drop.
const DESCENT_LIP = [
  [-9.972617,-9.149946,-8.487597,-7.971018],
  [-9.358986,-8.178926,-8.116059,-6.865904],
  [-8.387965,-7.565294,-7.215421,-6.343884],
] as const;

/** A narrow crest separates into sheets and fans out as it falls clear of the cliff. */
function cascadeRibbons(width: number, drop: number, seatDescent = false) {
  const positions: number[] = [], tex: number[] = [], tris: number[] = [];
  for(let band=-1;band<=1;band++){
    const start=positions.length/3;
    const lip=seatDescent?DESCENT_LIP[band+1]:undefined;
    for(const [row,t] of FRACTIONS.entries()){
      const center=band*width*(.235+.14*t);
      const spread=width*(band === 0 ? .175 : .122)*(1+1.32*t);
      const sweep=-1.6-18*Math.sqrt(t)-4*t*t;
      const y=-drop*t*(.88+.12*t)*(band === 0 ? 1 : .92);
      positions.push(center-spread,y,lip?.[row*2]??(sweep+band*1.35*t),
        center+spread,y,lip?.[row*2+1]??(sweep-band*1.35*t));
      tex.push(0,1-t,1,1-t);
    }
    for(let i=0;i<FRACTIONS.length-1;i++){
      const at=start+i*2;
      tris.push(at,at+2,at+1,at+1,at+2,at+3);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));
  geometry.setIndex(tris);
  return geometry;
}

export function addSkyfallCascades(group: THREE.Group, layeredRock=true) {
  const falls = layeredRock ? [...FALLS,ENTRY_FALL,BRIDGE_BACKDROP] : FALLS;
  const cascade = createScenicWaterfall('#91ddff', 'cascade');
  const bankGeometry=new THREE.CylinderGeometry(1,.42,1,9,2);
  const vertex=bankGeometry.getAttribute('position');
  const strata = [new THREE.Color('#79868b'),new THREE.Color('#667177'),new THREE.Color('#758469')];
  const color = new Float32Array(vertex.count*3);
  for(let i=0;i<vertex.count;i++){
    const x=vertex.getX(i), y=vertex.getY(i), z=vertex.getZ(i);
    const n=1+.09*Math.sin(Math.atan2(z,x)*5+y*11);
    vertex.setXYZ(i,x*n,y,z*n);
    strata[y > .2 ? 2 : y < -.2 ? 0 : 1]!.toArray(color,i*3);
  }
  bankGeometry.setAttribute('color',new THREE.BufferAttribute(color,3));
  bankGeometry.computeVertexNormals();
  const banks=new THREE.InstancedMesh(bankGeometry,new THREE.MeshStandardMaterial({
    vertexColors:true,flatShading:true,roughness:.98,
  }),falls.length);
  if(layeredRock)addSkyfallCascadeCliff(banks.material);
  banks.name='Skyfall waterfall rock lips';
  const pose=new THREE.Object3D();
  falls.forEach(([id,at,setback,crest,width,drop],index)=>{
    const backdrop=id==='midway-one';
    const station=backdrop?at:getSkyfallEdgeLength(id)*at;
    const frame=sampleSkyfallRoad(id,station);
    const outward=new THREE.Vector3(frame.right[0],0,frame.right[2]).normalize().multiplyScalar(Math.sign(setback));
    const waterfall=new THREE.Mesh(cascadeRibbons(width,drop,layeredRock&&index===2),cascade);
    waterfall.name='Skyfall hanging waterfall';
    if(backdrop)waterfall.userData.skyfallCascade='bridge-backdrop';
    waterfall.position.set(frame.point.x,frame.point.y+crest,frame.point.z).addScaledVector(outward,Math.abs(setback));
    // Turn the broad face partly toward the approach while keeping its crest
    // and little rock carrier together. The ribbon still drops clear of the road.
    const lead=sampleSkyfallRoad(id,station-240).point;
    const approach=new THREE.Vector3(waterfall.position.x-lead.x,0,waterfall.position.z-lead.z).normalize();
    const face=outward.clone().lerp(approach,.5).normalize();
    waterfall.rotation.y=Math.atan2(face.x,face.z);
    const depth = backdrop ? 172 : index === 2 ? 75 : 56;
    // Seat the wide cliff behind the crest, leaving the first water sheet
    // visible before it drops in front of the darker vertical rock.
    pose.position.copy(waterfall.position).addScaledVector(face,backdrop?36:15);
    pose.position.y+=1.8-depth/2;
    pose.rotation.copy(waterfall.rotation);
    pose.scale.set(width * (backdrop ? .88 : 1.26),depth,backdrop?40:25);
    pose.updateMatrix();
    banks.setMatrixAt(index,pose.matrix);
    group.add(waterfall);
  });
  banks.instanceMatrix.needsUpdate=true;
  group.add(banks);
  return cascade;
}
