import * as THREE from 'three';
import { makeRoadsterUpperShutLine } from './roadster-upper-shutline.ts';
import fit from '../assets-src/cars/roadster2/door-fit.json' with { type: 'json' };

type SidePoint = readonly [y: number, z: number];
interface Edge {
  points: readonly SidePoint[];
  width: number;
  first: string;
  second: string;
}
const frontZ = (y: number) => fit.frontZ + fit.frontSlope * (y - fit.sillY);
const rearZ = (y: number) => fit.rearZ - fit.rearSlope * (y - fit.sillY);
const frontY = [.36,.46,.60,.71,.81,.894];
const rearY = [.36,.46,.61,.72,.81,.908];

// Narrow shut lines sit around the aperture, not across the painted door panel.
// Raised-door studio photos show the front cut and the dark relief along the sill;
// the closed front three-quarter shows a much shallower crease under the glazing.
const edges: readonly Edge[] = [
  { points: frontY.map(y=>[y,frontZ(y)]), width: .004, first:'#838786', second:'#959998' },
  { points: rearY.map(y=>[y,rearZ(y)]), width: .0035, first:'#909493', second:'#7f8382' },
  { points: [-.86,-.60,-.22,.19,.57,.94].map(z=>[fit.sillY,z]), width:.006, first:'#373d42', second:'#262c30' },
  { points: [[.380,-.82], [.381,-.64], [.384,-.37], [.391,-.07], [.398,.28], [.409,.68], [.414,.88]], width:.014, first:'#10171c', second:'#38434b' },
];
const material = new THREE.MeshStandardMaterial({
  name: 'Roadster seated shut-line material', side:THREE.DoubleSide, vertexColors:true, metalness:.16, roughness:.60,
});
const probeMaterial = new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
const seat = .0011;
const cache = new WeakMap<THREE.BufferGeometry, Map<string,THREE.BufferGeometry>>();

/** Build paired surface-seated detail ribbons in the body's parent coordinates.
 *  Attach directly next to body, not to body itself (authored body meshes may be dequantized by local TRS).
 */
export function createRoadsterSideDetails(body:THREE.Mesh, compact=false, glass?:THREE.Mesh): THREE.Group {
  if(body.matrixAutoUpdate)body.updateMatrix();

  const group = new THREE.Group();
  group.name = 'Roadster side details';
  const transforms=cache.get(body.geometry) ?? new Map<string,THREE.BufferGeometry>();
  cache.set(body.geometry,transforms);
  const eye=glass?.geometry.uuid??'';
  const key=body.matrix.elements.join(',')+String(compact)+eye;
  const existing=transforms.get(key);
  if(existing){const mesh=new THREE.Mesh(existing,material);mesh.name='Roadster paired door shut lines and rocker relief';group.add(mesh);return group;}
  const section = new THREE.Mesh(body.geometry,probeMaterial);
  section.matrixWorld.copy(body.matrix);
  const ray=new THREE.Raycaster(), at=new THREE.Vector3(), forward=new THREE.Vector3();
  const vertices:number[]=[], shades:number[]=[], indices:number[]=[];
  for(const side of [-1,1]){
    forward.set(-side,0,0);
    for(const edge of edges){
      const path=edge.points;
      const palette=[new THREE.Color(edge.first),new THREE.Color(edge.second)];
      type Pair = [THREE.Vector3, THREE.Vector3];
      const project=(y:number,z:number):THREE.Vector3|undefined=>{
        ray.set(at.set(side*4,y,z),forward);
        const point=ray.intersectObject(section)[0]?.point;
        return point&&side*point.x>.58?point:undefined;
      };
      let previous=-1;
      const emit=(pair:Pair)=>{
        const j=vertices.length/3;
        pair.forEach(({x,y,z},k)=>{
          vertices.push(x+side*seat,y,z);
          const {r,g,b}=palette[k]; shades.push(r,g,b);
        });
        if(previous>=0){
          if(side>0)indices.push(previous,j,j+1,previous,j+1,previous+1);
          else indices.push(previous,j+1,j,previous,previous+1,j+1);
        }
        previous=j;
      };
      // A straight segment is free on a planar facet. Where the underlying
      // panel bends, subdivide in model space so the ribbon hugs the crease.
      const bridge=(a:Pair,b:Pair,depth:number)=>{
        const midY=(a[0].y+b[0].y)*.5,midZ=(a[0].z+b[0].z)*.5;
        const left=project(midY,midZ),right=project((a[1].y+b[1].y)*.5,(a[1].z+b[1].z)*.5);
        if(!left||!right){previous=-1;emit(b);return;}
        const middle:Pair=[left,right];
        const bends=(axis:0|1,t:number)=>{
          const u=a[axis],v=b[axis];
          const x=u.x+(v.x-u.x)*t,y=u.y+(v.y-u.y)*t,z=u.z+(v.z-u.z)*t;
          const hit=project(y,z);
          return !hit||Math.abs(hit.x-x)> (compact ? .003 : .00085);
        };
        const centreBends=(u:THREE.Vector3,v:THREE.Vector3,w:THREE.Vector3)=>{
          const hit=project((u.y+v.y+w.y)/3,(u.z+v.z+w.z)/3);
          return !hit||Math.abs(hit.x-(u.x+v.x+w.x)/3)>.0035;
        };
        if(depth<(compact?3:4) && ([.25,.5,.75].some(t=>bends(0,t)||bends(1,t))
          ||centreBends(a[0],b[0],b[1])||centreBends(a[0],b[1],a[1]))){
          bridge(a,middle,depth+1);bridge(middle,b,depth+1);
        }else emit(b);
      };
      let last:Pair|undefined;
      for(let i=0;i<path.length;i++){
        const [y,z]=path[i];
        const [ay,az]=path[Math.max(0,i-1)], [by,bz]=path[Math.min(path.length-1,i+1)];
        const dy=by-ay,dz=bz-az,length=Math.hypot(dy,dz)||1;
        const half=edge.width*(i===0||i===path.length-1?.175:.5);
        const left=project(y+dz/length*half,z-dy/length*half);
        const right=project(y-dz/length*half,z+dy/length*half);
        if(!left||!right){last=undefined;previous=-1;continue;}
        const next:Pair=[left,right];
        if(last)bridge(last,next,0);
        else emit(next);
        last=next;
      }
    }
  }
  const upper=glass&&makeRoadsterUpperShutLine(glass);
  if(upper){
    const uv=upper.attributes.position, colors=upper.attributes.color;
    for(let i=0;i<uv.count;i++){
      indices.push(vertices.length/3);
      vertices.push(uv.getX(i),uv.getY(i),uv.getZ(i));
      shades.push(colors.getX(i),colors.getY(i),colors.getZ(i));
    }
  }
  if(!indices.length)return group;
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(shades,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  transforms.set(key,geo);
  const mesh = new THREE.Mesh(geo,material);
  mesh.name='Roadster paired door shut lines and rocker relief';
  group.add(mesh);
  return group;
}
