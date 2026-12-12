import type { Group, Object3D } from 'three';

type Part=(g:Group,color:string,x:number,y:number,z:number,...size:number[])=>Object3D;

/** A single parked, upright scooter kit part, authored in metres (X along its wheels). */
export function buildTaipeiScooter(g:Group,box:Part,rod:Part):void {
  for(const x of [-.84,.86]){
    const tire=rod(g,'#20282e',x,.355,0,.37,.255);
    tire.rotation.x=Math.PI/2;
    const hub=rod(g,'#828b8c',x,.355,0,.16,.27);
    hub.rotation.x=Math.PI/2;
  }
  box(g,'#495459',-.10,.54,0,1.44,.17,.56);
  box(g,'#677b7d',-.37,.80,0,1.04,.39,.56).rotation.z=-.10;
  box(g,'#8d4c43',-.50,.935,0,.86,.28,.58).rotation.z=-.08;
  box(g,'#24282d',-.32,1.085,0,.98,.125,.55);
  box(g,'#8b5147',.619,.911,0,.235,.72,.52).rotation.z=.25;
  box(g,'#5d696d',.64,1.267,0,.34,.25,.48).rotation.z=.04;
  box(g,'#e8d8b8',.823,1.29,0,.055,.125,.31).rotation.z=.04;
  box(g,'#272e32',.48,1.44,0,.15,.10,.72);
  box(g,'#bc4d3e',-.923,.964,0,.075,.14,.37);
}
