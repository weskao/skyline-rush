import * as THREE from 'three';

type YZ = readonly [y:number,z:number];
type Pair = [THREE.Vector3,THREE.Vector3];
type Edge = { readonly points:readonly YZ[]; readonly width:number; readonly tint:readonly [string,string] };

const sill = .38;
const front = (y:number)=>-.74+.55*(y-sill);
const rear = (y:number)=>.68+.70*(y-sill);
const boundary = (ys:readonly number[], fn:(y:number)=>number): YZ[]=>ys.map(y=>[y,fn(y)]);
const doorOutline:readonly Edge[] = [
  { points:boundary([.402,.52,.65,.753], front), width:.009, tint:['#2d1c25','#71414d'] },
  { points:boundary([.402,.53,.65,.758], rear), width:.010, tint:['#683945','#221923'] },
  { points:[[.402,front(.402)],[.399,-.37],[.398,-.09],[.400,.34],[.402,rear(.402)]], width:.008, tint:['#452b36','#1a171e'] },
  { points:[[.753,front(.753)],[.755,-.22],[.753,.09],[.755,.53],[.758,rear(.758)]], width:.006, tint:['#4e2935','#9c5865'] },
];
const flankAccents:readonly Edge[] = [
  // Black sill stays below the cut. Its lower edge falls into the existing intake cove,
  // while the upper, muted wine-coloured facet picks up the GT's metallic paint.
  { points:[[.305,-.83],[.313,-.63],[.326,-.39],[.333,-.15],[.343,.17],[.355,.46],[.366,.69],[.369,.92]], width:.023, tint:['#101015','#35252e'] },
  // A short broken highlight emphasizes the raised haunch, not a continuous racing stripe.
  { points:[[.662,.29],[.675,.52],[.691,.73],[.704,.94],[.713,1.13]], width:.008, tint:['#60323e','#a9666d'] },
];

const fill=new THREE.MeshStandardMaterial({
  name:'Crimson GT paired shut-line finish',vertexColors:true,metalness:.20,roughness:.54,
});
const cache=new WeakMap<THREE.BufferGeometry,Map<string,THREE.BufferGeometry>>();
const pad=.00115;

// Orthographic side projection of an authored body. Bin the projected faces
// before fitting, so the 16k-triangle High shell is traversed once, not for each point.
function sideProjector(body:THREE.Mesh) {
  const position=body.geometry.getAttribute('position'),index=body.geometry.index;
  const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
  const bins: number[][][]=Array.from({length:192},()=>[]);
  const row=(y:number)=>Math.min(11,Math.max(0,Math.floor((y-.22)*18)));
  const col=(z:number)=>Math.min(15,Math.max(0,Math.floor((z+.95)*7)));
  for(let i=0;i<(index?.count??position.count);i+=3){
    a.fromBufferAttribute(position,index?.getX(i)??i).applyMatrix4(body.matrix);
    b.fromBufferAttribute(position,index?.getX(i+1)??i+1).applyMatrix4(body.matrix);
    c.fromBufferAttribute(position,index?.getX(i+2)??i+2).applyMatrix4(body.matrix);
    const minY=Math.min(a.y,b.y,c.y),maxY=Math.max(a.y,b.y,c.y);
    const minZ=Math.min(a.z,b.z,c.z),maxZ=Math.max(a.z,b.z,c.z);
    if(maxY<.24||minY>.81||maxZ<-.9||minZ>1.18)continue;
    const by=b.y-a.y,bz=b.z-a.z,cy=c.y-a.y,cz=c.z-a.z;
    const det=by*cz-bz*cy;
    if(Math.abs(det)<1e-11)continue;
    const facet=[a.x,a.y,a.z,b.x-a.x,c.x-a.x,by,bz,cy,cz,1/det];
    for(let y=row(minY);y<=row(maxY);y++)for(let z=col(minZ);z<=col(maxZ);z++)bins[y*16+z].push(facet);
  }
  return (side:number,y:number,z:number)=>{
    let best=.60;
    for(const [x,y0,z0,bx,cx,by,bz,cy,cz,inv] of bins[row(y)*16+col(z)]){
      const dy=y-y0,dz=z-z0;
      const u=(dy*cz-dz*cy)*inv,v=(by*dz-bz*dy)*inv;
      if(u>=-1e-9&&v>=-1e-9&&u+v<=1+1e-9)best=Math.max(best,side*(x+bx*u+cx*v));
    }
    return best>.60?new THREE.Vector3(side*best,y,z):undefined;
  };
}

function project(body:THREE.Mesh, profile:readonly Edge[]):THREE.BufferGeometry|undefined {
  const vertices:number[]=[], colors:number[]=[], indices:number[]=[];
  const silhouette=sideProjector(body);
  for(const side of [-1,1]){
    const hit=(y:number,z:number)=>silhouette(side,y,z);
    for(const {points,width,tint} of profile){
      const shade=tint.map(c=>new THREE.Color(c));
      let prev=-1;
      const write=(pair:Pair)=>{
        const i=vertices.length/3;
        for(let j=0;j<2;j++){
          const {x,y,z}=pair[j],{r,g,b}=shade[j];
          vertices.push(x+side*pad,y,z);colors.push(r,g,b);
        }
        if(prev>=0){
          if(side>0)indices.push(prev,i,i+1,prev,i+1,prev+1);
          else indices.push(prev,i+1,i,prev,prev+1,i+1);
        }
        prev=i;
      };
      const bridge=(a:Pair,b:Pair,depth:number)=>{
        const onEdge=(edge:0|1,t:number)=>{
          const u=a[edge],v=b[edge];
          return hit(u.y+(v.y-u.y)*t,u.z+(v.z-u.z)*t);
        };
        const l=onEdge(0,.5),r=onEdge(1,.5);
        if(!l||!r){prev=-1;write(b);return;}
        const bends=(edge:0|1,t:number)=>{
          const p=onEdge(edge,t);
          return p&&Math.abs(p.x-(a[edge].x+(b[edge].x-a[edge].x)*t))>.002;
        };
        if(depth<5&&([.25,.5,.75].some(t=>bends(0,t)||bends(1,t)))){
          bridge(a,[l,r],depth+1);bridge([l,r],b,depth+1);
        }else write(b);
      };
      let last:Pair|undefined;
      points.forEach(([y,z],n)=>{
        const [ay,az]=points[Math.max(0,n-1)],[by,bz]=points[Math.min(points.length-1,n+1)];
        const dy=by-ay,dz=bz-az,length=Math.hypot(dy,dz)||1;
        const half=width*(n===0||n===points.length-1?.20:.5);
        const l=hit(y+dz/length*half,z-dy/length*half);
        const r=hit(y-dz/length*half,z+dy/length*half);
        if(!l||!r){last=undefined;prev=-1;return;}
        const next:Pair=[l,r];
        if(last)bridge(last,next,0);else write(next);
        last=next;
      });
    }
  }
  if(!indices.length)return;
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** GT-only seated details for both flanks. Attach these parent-space positions alongside the uncut body. */
export function createCrimsonGtSideDetails(body:THREE.Mesh, authoredDoors = false):THREE.Group {
  if(body.matrixAutoUpdate)body.updateMatrix();
  const group=new THREE.Group();
  group.name='Crimson GT side details';
  const key=body.matrix.elements.join(',') + (authoredDoors ? ':authored' : '');
  const instances=cache.get(body.geometry)??new Map<string,THREE.BufferGeometry>();
  cache.set(body.geometry,instances);
  const geometry=instances.get(key)??project(body, authoredDoors ? flankAccents : [...doorOutline, ...flankAccents]);
  if(geometry){
    instances.set(key,geometry);
    const mesh=new THREE.Mesh(geometry,fill);
    mesh.name=authoredDoors ? 'Crimson GT upper haunch and cove' : 'Crimson GT door seams, upper haunch and cove';
    group.add(mesh);
  }
  return group;
}
