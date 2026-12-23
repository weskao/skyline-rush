import { BoxGeometry, BufferAttribute, type BufferGeometry, Color, type Group, Mesh } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Box=[x:number,y:number,z:number,w:number,h:number,d:number];
interface Gable {
  /** Wall face from the middle, its two window columns, the rows and the height of each floor band. */
  half:number; from:number; to:number; rows:readonly number[]; bands:readonly number[];
}

/** The two street-facing end walls: window surrounds and bands, and the panes inside the surrounds. */
export function gableRelief({half,from,to,rows,bands}:Gable):{trim:Box[];panes:Box[]}{
  const trim:Box[]=[], panes:Box[]=[], depth=to-from;
  for(const side of [-1,1]){
    const x=side*half;
    trim.push([x,.8,(from+to)/2,.44,1.6,depth]);
    for(const y of bands)trim.push([x,y,(from+to)/2,.36,.44,depth]);
    for(const y of rows)for(const part of [.27,.73]){
      const z=from+depth*part;
      trim.push([x,y,z,.3,3.1,2.9]);
      panes.push([x,y,z,.46,2.4,2.2]);
    }
  }
  return {trim,panes};
}

const HOUSES:Record<string,Gable & {tint:string}>={
  shop:{half:7.5,from:-4,to:8,rows:[7,13,19],bands:[10,16],tint:'#6d625c'},
  arcade:{half:8.5,from:-3.5,to:9.5,rows:[10,16,21],bands:[13,18.6],tint:'#8c675e'},
};

function bake(source:BufferGeometry,boxes:Box[],tint?:string):BufferGeometry{
  const rgb=new Color(tint), parts=boxes.map(([x,y,z,w,h,d])=>{
    const part=new BoxGeometry(w,h,d).translate(x,y,z), count=part.getAttribute('position').count;
    part.deleteAttribute('uv');part.clearGroups();
    if(tint){
      const color=new Float32Array(count*3);
      for(let i=0;i<count;i++)rgb.toArray(color,i*3);
      part.setAttribute('color',new BufferAttribute(color,3));
    }
    return part;
  });
  try{
    const merged=mergeGeometries([source,...parts]);
    if(!merged)throw Error('Taipei side-wall relief must share the house vertex fields');
    return merged;
  }finally{for(const part of parts)part.dispose();}
}

/** Swap a baked house for one with dressed side walls: same materials, same two draws. */
export function createTaipeiGables(){
  const dressed=new Map<string,BufferGeometry[]>();
  return {
    apply(group:Group,{kind}:{kind:string}):void{
      const house=HOUSES[kind], [shell,windows]=group.children;
      if(!house||!(shell instanceof Mesh)||!(windows instanceof Mesh))return;
      let pair=dressed.get(kind);
      if(!pair){
        const {trim,panes}=gableRelief(house);
        dressed.set(kind,pair=[bake(shell.geometry,trim,house.tint),bake(windows.geometry,panes)]);
      }
      [shell.geometry,windows.geometry]=pair;
    },
    dispose():void{
      for(const pair of dressed.values())for(const geometry of pair)geometry.dispose();
      dressed.clear();
    },
  };
}
