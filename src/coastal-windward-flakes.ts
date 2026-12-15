import type { Group, Mesh } from 'three';

type VergeItem={distance:number;side:number;kind:string;slot:number;offset:number};
type BankHeight=(id:string,distance:number,side:number,offset:number)=>number|null|undefined;
const WINDWARD_STONES=[
  [3382.6665748,0,21],
  [3406.4088951,1,22],
  [4065.9234644,3,25],
] as const;

/** Seat existing grass-base stones on the slope, rather than adding a separate cliff batch. */
export function fitCoastalWindwardFlakes(prop:Group,id:string,item:VergeItem,tier:string,finite:boolean,height:BankHeight){
  if(id!=='coastal'||!finite||(tier!=='medium'&&tier!=='high')||item.side!==-1||item.kind!=='dune-grass')return false;
  if(!WINDWARD_STONES.some(([s,slot,offset])=>Math.abs(item.distance-s)<.01&&item.slot===slot&&item.offset===offset))return false;
  const stone=prop.children[9] as Mesh|undefined;
  if(prop.children.length!==10||!stone?.isMesh||stone.geometry.type!=='SphereGeometry'||
     stone.position.x!==1||stone.position.y!==0||stone.position.z!==0||
     stone.scale.x!==3||stone.scale.y!==3||stone.scale.z!==3)return false;
  const inland=height(id,item.distance,item.side,item.offset+.5);
  const roadward=height(id,item.distance,item.side,item.offset-.5);
  if(typeof inland!=='number'||typeof roadward!=='number'||!Number.isFinite(inland-roadward))return false;
  stone.position.set(.20,-.58,0);
  stone.rotation.z=-Math.atan(inland-roadward);
  stone.scale.set(2.2,.72,4.75);
  return true;
}
