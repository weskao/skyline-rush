import { BufferAttribute, Color, CylinderGeometry, IcosahedronGeometry, MathUtils, Vector3, type BufferGeometry } from 'three';
import type { SkyfallObstacle } from './skyfall-archipelago.ts';

// Damp foot, slate, limestone and lichen: the hanging islands' own beds. The unstable platform keeps its amber warning.
const ROCK = [0x3f4a4c,0x596777,0x929387,0x7d854d].map(hex=>new Color(hex));
const WARNING = [0x6b5636,0xb98a48,0xe4b46a,0xf0c987].map(hex=>new Color(hex));

/** A split boulder or a drum column, drawn inside the obstacle's unchanged solid radius. Look only. */
export function skyfallObstacleGeometry(o: SkyfallObstacle): BufferGeometry {
  const column=o.kind==='column', height=column?12:o.radius*2;
  const geometry=column?new CylinderGeometry(o.radius*.7,o.radius,height,9,8):new IcosahedronGeometry(o.radius,3);
  // Cleavage planes give the boulder its broad split faces; the seed varies them between obstacles.
  const cuts=Array.from({length:column?0:11},(_,i)=>{
    const y=1-(i+.5)*2/11, turn=i*2.39996+o.seed;
    return new Vector3(Math.cos(turn)*Math.sqrt(1-y*y),y,Math.sin(turn)*Math.sqrt(1-y*y)).multiplyScalar(1/(.82+.09*(1+Math.sin(i*2.7+o.seed))));
  });
  const position=geometry.getAttribute('position'), colors=new Float32Array(position.count*3);
  const v=new Vector3(), ink=new Color(), palette=o.kind==='crumbling-platform'?WARNING:ROCK;
  for(let i=0;i<position.count;i++){
    v.fromBufferAttribute(position,i);
    const level=v.y/height+.5;
    const chip=.5+.5*Math.sin(v.x*1.9+o.seed)*Math.cos(v.z*2.3-v.y*1.4);
    if(column){
      const drum=(Math.round(level*8)%2?.93:1)-.05*chip*(level>0?1:0);
      v.x*=drum; v.z*=drum;
    }else{
      const cut=Math.max(...cuts.map(plane=>plane.dot(v)))/o.radius;
      v.multiplyScalar(Math.max(.8,Math.min(1,1/cut)-.03*chip));
    }
    position.setXYZ(i,v.x,v.y,v.z);
    const bed=MathUtils.clamp(level*3+.55*(chip-.5),0,2.999), at=Math.floor(bed);
    ink.lerpColors(palette[at]!,palette[at+1]!,bed-at).multiplyScalar(.84+.24*chip).toArray(colors,i*3);
  }
  geometry.setAttribute('color',new BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return geometry;
}
