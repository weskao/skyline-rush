import * as T from 'three';
import { doorAperture, roadsterFit } from './roadster-door-aperture.ts';

const cache=new WeakMap<T.BufferGeometry,Map<string,T.BufferGeometry>>();
export const ROADSTER_CANOPY_SHUTLINE_OFFSET=.0038;

/** Cut lines come from the exact same aperture as the moving T-top glass. */
export function makeRoadsterUpperShutLine(glass:T.Mesh): T.BufferGeometry|undefined {
  if(glass.matrixAutoUpdate)glass.updateMatrix();
  const key=glass.matrix.elements.join(','), models=cache.get(glass.geometry)??new Map<string,T.BufferGeometry>();
  cache.set(glass.geometry,models);
  if(models.has(key))return models.get(key);
  const source=glass.geometry.getAttribute('position'),index=glass.geometry.index;
  const verts=Array.from({length:source.count},(_,i)=>new T.Vector3().fromBufferAttribute(source,i).applyMatrix4(glass.matrix));
  const positions:number[]=[], smooth:number[]=[];
  for(const side of [-1,1]){
    const planes=doorAperture(side,roadsterFit,true);
    for(let i=0;i<(index?.count??source.count);i+=3){
      const tri=[0,1,2].map(j=>verts[index?.getX(i+j)??i+j]!);
      for(const k of [0,2,3]){
        const plane=planes[k]!, hits:T.Vector3[]=[];
        for(let j=0;j<3;j++){
          const a=tri[j]!,b=tri[(j+1)%3]!,da=plane(a),db=plane(b);
          if((da>=0)!==(db>=0))hits.push(a.clone().lerp(b,da/(da-db)));
        }
        if(hits.length!==2)continue;
        let [a,b]=hits, intersects=true;
        for(const other of planes){
          if(other===plane)continue;
          const da=other(a!),db=other(b!);
          if(da<0&&db<0){intersects=false;break;}
          if(da<0||db<0){
            const p=a!.clone().lerp(b!,da/(da-db));
            if(da<0)a=p;else b=p;
          }
        }
        if(!intersects||a!.distanceToSquared(b!)<1e-9)continue;
        // Widen perpendicular to the projected cut; small enough to sit above both
        // the dark glass and the thin painted frame on the same source face.
        const dx=b!.x-a!.x,dz=b!.z-a!.z,m=Math.hypot(dx,dz);
        if(m<1e-7)continue;
        const offset=new T.Vector3(-dz/m*.0024,ROADSTER_CANOPY_SHUTLINE_OFFSET,dx/m*.0024);
        const ou=new T.Vector3(offset.x,offset.y,offset.z), iv=new T.Vector3(-offset.x,offset.y,-offset.z);
        const q=[a!.clone().add(ou),a!.clone().add(iv),b!.clone().add(ou),b!.clone().add(iv)];
        for(const j of [0,1,2,1,3,2]){positions.push(...q[j]!.toArray());smooth.push(.065,.074,.085);}
      }
    }
  }
  if(!positions.length)return;
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(smooth,3));
  geometry.computeVertexNormals();
  models.set(key,geometry);
  return geometry;
}
