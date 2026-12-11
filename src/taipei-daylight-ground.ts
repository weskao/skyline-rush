import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshStandardMaterial, MathUtils, type Group } from 'three';
import { trackFrame } from './track-paths.ts';

const FROM=3745, TO=4535, STEP=20, INNER=18.66;
const strips=[
  [INNER,-.23,'#838782'], [30,-.20,'#777b72'], [47,-.33,'#666d59'],
  [63,-.46,'#666b62'], [89,-.68,'#636e6b'], [116,-1.02,'#536374'],
] as const;

/** Ground behind the existing sidewalk in the open blocks, not part of the drivable surface. */
export function createTaipeiDaylightGeometry(){
  const points:number[]=[], colors:number[]=[], indices:number[]=[];
  const swatches=strips.map(([, ,color])=>new Color(color));
  const rows=Math.ceil((TO-FROM)/STEP);
  for(const side of [-1,1]){
    for(let row=0;row<=rows;row++){
      const station=Math.min(TO,FROM+row*STEP),f=trackFrame('taipei',station,true);
      const spread=.04+.96*MathUtils.smoothstep(Math.min(station-FROM,TO-station),0,110);
      for(const [column,[width,y]] of strips.entries()){
        const x=side*(INNER+(width-INNER)*spread);
        points.push(f.point.x+x*f.right[0]+y*f.up[0],f.point.y+x*f.right[1]+y*f.up[1],f.point.z+x*f.right[2]+y*f.up[2]);
        swatches[column]!.toArray(colors,colors.length);
        if(row&&column){
          const d=points.length/3-1,c=d-1,b=d-strips.length,a=b-1;
          if(side>0)indices.push(a,b,c,b,d,c);
          else indices.push(a,c,b,b,c,d);
        }
      }
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createTaipeiDaylightGround(parent:Group){
  let mesh:Mesh<BufferGeometry,MeshStandardMaterial>|undefined;
  const dispose=()=>{
    if(!mesh)return;
    mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();mesh=undefined;
  };
  return {
    update(track:string,station:number,quality:string,endless:boolean){
      if(track!=='taipei'||endless){dispose();return;}
      const visible=quality!=='low'&&station>FROM-40&&station<TO+120;
      if(!mesh&&visible){
        mesh=new Mesh(createTaipeiDaylightGeometry(),new MeshStandardMaterial({vertexColors:true,roughness:.95}));
        mesh.name='Taipei daylight block ground';
        parent.add(mesh);
      }
      if(mesh)mesh.visible=visible;
    },
    dispose,
  };
}
