import * as THREE from 'three';
import { getSkyfallEdgeLength, hasSkyfallRoadContact, sampleSkyfallRoad, SKYFALL_COURSE } from './skyfall-archipelago.ts';
import { constrainSkyfallIslandY } from './skyfall-island-clearance.ts';

// Cross-section of a weathered overhang: broad cap, fractured shoulder, unequal hanging tips.
const RIM = [
  [-1.12,-2.8,0],[-.48,-2.1,1],[.46,-2.14,1],[1.14,-2.9,0],
  [1.01,-9.6,2],[.71,-22.4,3],[.21,-37.2,4],[-.24,-42,4],[-.72,-28.1,3],[-.97,-12.2,2],
] as const;
const WEATHERED = [0x687d70,0x8a9179,0x737d7a,0x5c6e72,0x485d68].map(hex=>new THREE.Color(hex));
const ROWS = [0,.14,.32,.52,.72,.88,1];

export function addSkyfallGapPlinths(group:THREE.Group,edgeId:string,start:number,end:number):void {
  const edge=SKYFALL_COURSE.edges.find(e=>e.id===edgeId);
  if(edge?.mode!=='air')return;
  const length=getSkyfallEdgeLength(edgeId);
  const vertices:number[]=[], colors:number[]=[], indices:number[]=[];
  for(const gap of edge.gaps){
    for(const [from,to] of [[Math.max(0,gap.from-59),gap.from-6],[gap.to+6,Math.min(length,gap.to+79)]]){
      const centre=(from+to)/2;
      if(centre<start||centre>=end||to-from<9||!hasSkyfallRoadContact(edgeId,from)||!hasSkyfallRoadContact(edgeId,to))continue;
      const first=vertices.length/3;
      for(const [r,t] of ROWS.entries()){
        const frame=sampleSkyfallRoad(edgeId,THREE.MathUtils.lerp(from,to,t));
        // Where the safe route passes underneath, the cliff belongs below both
        // roadbeds. Radius includes the across-row interpolation footprint.
        const bank=Math.abs(frame.right[1])*(frame.width/2+3);
        const rimY=frame.point.y+bank-1.7;
        const drop=rimY-constrainSkyfallIslandY(frame.point.x,rimY,frame.point.z,frame.width*.63+14,edgeId);
        const wide=.80+.20*Math.sin(Math.PI*t)+.038*Math.sin(r*2.68+centre);
        const hanging=.69+.30*Math.sin(Math.PI*t)+.13*Math.sin(r*2.15+centre);
        for(const [i,[x,y,tint]] of RIM.entries()){
          const lateral=x*(frame.width/2+2.2)*wide;
          const elevation=y*(tint<2?1:hanging)+.5*Math.sin(i*1.47+r*2.31)*Number(tint>1);
          vertices.push(frame.point.x+frame.right[0]*lateral+frame.up[0]*elevation,
            frame.point.y+frame.right[1]*lateral+frame.up[1]*elevation-drop,
            frame.point.z+frame.right[2]*lateral+frame.up[2]*elevation);
          const color=WEATHERED[tint], shade=.94+.10*Math.sin(r*2.7+i*4.2+centre);
          colors.push(color.r*shade,color.g*shade,color.b*shade);
        }
      }
      for (let row=0;row<ROWS.length-1;row++) {
        for (let i=0;i<RIM.length;i++) {
          const a=first+row*RIM.length+i, b=first+row*RIM.length+(i+1)%RIM.length;
          indices.push(a,b,a+RIM.length,b,b+RIM.length,a+RIM.length);
        }
      }
      const last=first+(ROWS.length-1)*RIM.length;
      for(let i=1;i<RIM.length-1;i++)indices.push(first,first+i+1,first+i,last,last+i,last+i+1);
    }
  }
  if(!indices.length)return;
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:.98,flatShading:true,side:THREE.DoubleSide,
  }));
  mesh.name=`Skyfall ${edgeId} flight cliff plinths`;
  group.add(mesh);
}
