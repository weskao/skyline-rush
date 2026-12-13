import { Color, Float32BufferAttribute, MathUtils, type Mesh } from 'three';
import { trackFrame } from './track-paths.ts';
import { COASTAL_SEA_LEVEL } from './coastal-waterline.ts';

export const COASTAL_BAY_BLUFF_FROM=6600, COASTAL_BAY_BLUFF_TO=10560;
export const COASTAL_BAY_ROCK_SITE=120;
const DRY=new Color('#776b57'), SHALE=new Color('#524f49'), WET=new Color('#3e4d4d');

/** Carry the actual outer lip down to the ocean without altering the road-side bank. */
export function appendCoastalBayBluff(mesh: Mesh,from:number,to:number,rows:number):void {
  if(from<COASTAL_BAY_BLUFF_FROM||to>COASTAL_BAY_BLUFF_TO||rows<2)return;
  const g=mesh.geometry, position=g.getAttribute('position'), color=g.getAttribute('color');
  if(!g.index||!color||position.count<rows*8)return;
  const first=position.count, startIndex=g.index.count, points:number[]=[], colors:number[]=[], faces:number[]=[];
  const shade=new Color();
  for(let r=0;r<rows;r++){
    const s=MathUtils.lerp(from,to,r/(rows-1)), v=rows*4+r*4+3;
    const x=position.getX(v), y=position.getY(v), z=position.getZ(v);
    const [rx,,rz]=trackFrame('coastal',s,true).right;
    const edge=MathUtils.smoothstep(Math.min(s-COASTAL_BAY_BLUFF_FROM,COASTAL_BAY_BLUFF_TO-s),0,150);
    const grain=Math.sin(s*.053)*.65+Math.sin(s*.097+.56)*.35;
    const foot=MathUtils.lerp(y-.08,Math.min(y-.82,COASTAL_SEA_LEVEL-.75-.12*grain),edge);
    const knee=MathUtils.lerp(y,foot,.57+grain*.11);
    const batter=(.06+.94*edge)*(3.7+1.25*Math.sin(s*.039)+.46*grain);
    const shelf=batter*(2.4+.27*Math.sin(s*.061));
    points.push(x,y,z, x+rx*batter,knee,z+rz*batter, x+rx*shelf,foot,z+rz*shelf);
    colors.push(color.getX(v),color.getY(v),color.getZ(v));
    shade.copy(SHALE).lerp(DRY,.53+.31*grain).multiplyScalar(.85+.15*Math.cos(s*.072));
    colors.push(shade.r,shade.g,shade.b);
    shade.copy(WET).lerp(SHALE,.23+.15*grain);
    colors.push(shade.r,shade.g,shade.b);
    if(r){
      const a=first+(r-1)*3,b=a+3;
      faces.push(a,a+1,b,a+1,b+1,b, a+1,a+2,b+1,a+2,b+2,b+1);
    }
  }
  g.setAttribute('position',new Float32BufferAttribute([...position.array,...points],3));
  g.setAttribute('color',new Float32BufferAttribute([...color.array,...colors],3));
  g.setIndex([...g.index.array,...faces]);
  const path=g.getAttribute('coastalPathSite');
  if(path){
    // No road station or negative wind marker. Lateral values above the old
    // bank width encode normalized drop from the lip to the wet toe.
    const sites=new Float32Array((first+rows*3)*2);
    sites.set(path.array);
    for(let i=0;i<rows*3;i++)sites[(first+i)*2+1]=COASTAL_BAY_ROCK_SITE+(i%3)*.5;
    g.setAttribute('coastalPathSite',new Float32BufferAttribute(sites,2));
  }
  g.computeVertexNormals();
  g.computeBoundingBox();g.computeBoundingSphere();
  g.userData.coastalBayBluff={first,startIndex,rows};
}
