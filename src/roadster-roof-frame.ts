import * as THREE from 'three';

type Point = readonly [x:number,y:number];
type Slice = readonly [Point,Point];
// Fraction of the glass's z length, path between outer jamb (0) and roof crease (1), width in model units.
// The broad front pillars become shallow rails, then lower and flare across the aft glass edge.
export const ROADSTER_ROOF_FRAME_STATIONS = [
  [.006,.10,.082], [.057,.17,.108], [.147,.46,.105], [.236,.82,.096],
  [.305,.99,.088], [.455,1,.074], [.615,.96,.077], [.747,.76,.092],
  [.865,.51,.101], [.943,.34,.082], [.994,.23,.048],
] as const;
const cache = new WeakMap<THREE.BufferGeometry, Map<string,THREE.BufferGeometry>>();

function fit(glass:THREE.Mesh, smooth:boolean): THREE.BufferGeometry|undefined {
  const source=glass.geometry.getAttribute('position'),index=glass.geometry.index;
  const points=Array.from({length:source.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(source,i).applyMatrix4(glass.matrix));
  let zMin=Infinity,zMax=-Infinity;
  points.forEach(p=>{zMin=Math.min(zMin,p.z);zMax=Math.max(zMax,p.z);});
  if(zMax-zMin<.5)return;
  const facets: THREE.Vector3[][]=[];
  for(let i=0;i<(index?.count??points.length);i+=3)facets.push([0,1,2].map(j=>points[index?.getX(i+j)??i+j]));

  function slice(z:number):Slice[] {
    const result:Slice[]=[];
    for(const face of facets){
      const cross:Point[]=[];
      for(let j=0;j<3;j++){
        const a=face[j],b=face[(j+1)%3];
        // Half-open intervals on each segment avoid re-adding stationary corners.
        if(z<Math.min(a.z,b.z)||z>=Math.max(a.z,b.z))continue;
        const t=(z-a.z)/(b.z-a.z);
        cross.push([THREE.MathUtils.lerp(a.x,b.x,t),THREE.MathUtils.lerp(a.y,b.y,t)]);
      }
      if(cross.length===2)result.push([cross[0],cross[1]]);
    }
    return result;
  }

  function heightAt(slices:Slice[],x:number): number {
    let y=-Infinity;
    for(const [[ax,ay],[bx,by]] of slices){
      if(x<Math.min(ax,bx)-1e-8||x>Math.max(ax,bx)+1e-8||Math.abs(bx-ax)<1e-9)continue;
      y=Math.max(y,THREE.MathUtils.lerp(ay,by,(x-ax)/(bx-ax)));
    }
    return y;
  }

  function skin(slices:Slice[],side:number,fraction:number,width:number): Point[]|undefined {
    const cross=slices.flat();
    const peak=cross.reduce((max,p)=>Math.max(max,p[1]),-Infinity);
    const outer=cross.reduce((max,[x])=>Math.max(max,side*x),0);
    const height=(u:number)=>heightAt(slices,side*u);
    let ridge=0,bend=-Infinity;
    for(const [x,y] of cross){
      const u=side*x;
      if(u<.35||u>outer-.004||peak-y>.043)continue;
      const off=Math.min(.021,(outer-u)*.85);
      const mid=height(u), score=(mid*2-height(u-off)-height(u+off))/off;
      if(score>bend){ridge=u;bend=score;}
    }
    if(ridge<.35||outer<.40)return;
    const middle=THREE.MathUtils.lerp(outer,ridge,fraction);
    const inner=Math.min(middle-width*.56,outer-.012);
    const edge=Math.min(outer-.00065,middle+width*.44);
    const columns=[inner,edge].map(u=>[side*u,height(u)+.00135] as const);
    if(columns.some(p=>!Number.isFinite(p[1])))return;
    return side>0?columns:columns.reverse();
  }

  const positions:number[]=[],triangles:number[]=[];
  const sections=ROADSTER_ROOF_FRAME_STATIONS.map(([t,fraction,width],i,stations)=>{
    const leading=smooth&&i===0,trailing=smooth&&i===stations.length-1;
    const z=THREE.MathUtils.lerp(zMin,zMax,leading ? .000001 : trailing ? .999999 : t);
    const position=trailing ? .17 : fraction;
    return { z,fraction:position,width,slices:slice(z) };
  });

  // Clip each projected rail tile onto the source canopy faces. Their piecewise
  // planes then give exact height throughout the strip, including the hard fold.
  type XZ = readonly [x:number,z:number];
  const crossXZ=(a:XZ,b:XZ,p:XZ)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
  const domains=facets.map(vertices=>{
    const [a,b,c]=vertices, outline=vertices.map(({x,z}):XZ=>[x,z]);
    const det=crossXZ(outline[0],outline[1],outline[2]);
    return { a,b,c,outline,det, minZ:Math.min(a.z,b.z,c.z),maxZ:Math.max(a.z,b.z,c.z) };
  }).filter(f=>Math.abs(f.det)>1e-10);

  function tile(shape:XZ[],front:number,rear:number) {
    for(const {a,b,c,outline,det,minZ,maxZ} of domains){
      if(front>=maxZ || rear<=minZ)continue;
      let polygon=shape;
      const dir=Math.sign(det);
      for(let edge=0;edge<3&&polygon.length>=3;edge++){
        const cut:XZ[]=[],u=outline[edge],v=outline[(edge+1)%3];
        for(let i=0;i<polygon.length;i++){
          const p=polygon[i],q=polygon[(i+1)%polygon.length];
          const pD=dir*crossXZ(u,v,p),qD=dir*crossXZ(u,v,q);
          if(pD>=0)cut.push(p);
          if((pD<0)!==(qD<0)){
            const t=pD/(pD-qD);
            cut.push([THREE.MathUtils.lerp(p[0],q[0],t),THREE.MathUtils.lerp(p[1],q[1],t)]);
          }
        }
        polygon=cut;
      }
      if(polygon.length<3)continue;
      const start=positions.length/3;
      for(const p of polygon){
        const wb=crossXZ(outline[2],outline[0],p)/det;
        const wc=crossXZ(outline[0],outline[1],p)/det;
        positions.push(p[0],a.y+(b.y-a.y)*wb+(c.y-a.y)*wc+.00135,p[1]);
      }
      const faces=THREE.ShapeUtils.triangulateShape(polygon.map(([x,z])=>new THREE.Vector2(x,z)),[]);
      for(const [i,j,k] of faces){
        const area=crossXZ(polygon[i],polygon[j],polygon[k]);
        if(Math.abs(area)>1e-9)triangles.push(start+i,start+(area<0?j:k),start+(area<0?k:j));
      }
    }
  }

  function smoothStrip(rows:{z:number;left:number;right:number}[]) {
    const curve=new THREE.CatmullRomCurve3(rows.map(({left,right,z})=>new THREE.Vector3(left,right,z)));
    const path=curve.getPoints((rows.length-1)*16);
    const stride=11,start=positions.length/3;
    for(const {x:left,y:right,z} of path){
      const slices=slice(z);
      const cross=slices.flat().map(([x])=>x);
      const lo=Math.min(...cross)+.00065,hi=Math.max(...cross)-.00065;
      for(let column=0;column<stride;column++){
        const x=THREE.MathUtils.clamp(THREE.MathUtils.lerp(left,right,column/(stride-1)),lo,hi);
        positions.push(x,heightAt(slices,x)+.005,z);
      }
    }
    for(let i=0;i<path.length-1;i++){
      for(let j=0;j<stride-1;j++){
        const a=start+i*stride+j,b=a+stride;
        triangles.push(a,b,a+1,a+1,b,b+1);
      }
    }
  }

  for(const side of [-1,1]){
    const rows: { z:number;left:number;right:number }[]=[];
    const strip=()=>{
      if(rows.length>=2){
        if(smooth)smoothStrip(rows);
        else tile([...rows.map(({left,z}):XZ=>[left,z]),...rows.map(({right,z}):XZ=>[right,z]).reverse()],
          rows[0].z,rows[rows.length-1].z);
      }
      rows.length=0;
    };
    for(const {z,fraction,width,slices} of sections){
      const row=skin(slices,side,fraction,width);
      if(!row){strip();continue;}
      rows.push({z,left:row[0][0],right:row[1][0]});
    }
    strip();
  }
  if(triangles.length===0)return;
  const result=new THREE.BufferGeometry();
  result.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  result.setIndex(triangles);
  result.computeVertexNormals();
  return result;
}

/** A painted pair of A-pillars/roof rails, laid over the source glazing in its mesh-parent coordinates. */
export function createRoadsterRoofFrame(glass:THREE.Mesh,paint:THREE.Material,smooth=false):THREE.Mesh|undefined {
  if(glass.matrixAutoUpdate)glass.updateMatrix();
  const key=glass.matrix.elements.join(',')+(smooth?':smooth':'');
  const models=cache.get(glass.geometry)??new Map<string,THREE.BufferGeometry>();
  cache.set(glass.geometry,models);
  const geometry=models.get(key)??fit(glass,smooth);
  if(!geometry)return;
  models.set(key,geometry);
  const frame=new THREE.Mesh(geometry,paint);
  frame.name='Roadster painted canopy frame';
  return frame;
}
