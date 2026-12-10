import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import profile from '../assets-src/cars/roadster2/lower-outlet-photo-profile.json' with { type: 'json' };

// Photo-based game-space styling, not an inferred OEM cross section.
const columns = [-1,-.82,-.48,0,.48,.82,1];
function panel(rows) {
  const vertices = [], indices = [];
  for (const t of columns) for (const [width,y,z,up,sweep] of rows) {
    const edge = Math.abs(t);
    vertices.push(width*t,y+up*edge**4,z-sweep*edge**2);
  }
  const stride = rows.length;
  for (let c=0;c<columns.length-1;c++) for (let r=0;r<stride-1;r++) {
    const a=c*stride+r,b=a+stride;
    indices.push(a,a+1,b,b,a+1,b+1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3)).setIndex(indices);
  g.computeVertexNormals();
  return g;
}
// No insert, pedestal, or plate outline. The upper shoulder catches the light and
// the lower return rolls into the dark fascia rather than reading as a sticker.
const scoopRows = [[.978,.848,2.417,.012,.029],[.988,.780,2.410,.013,.034],[.952,.734,2.395,.010,.036]];
export const roadsterRearScoop = panel(scoopRows);
const authoredPaint = mergeGeometries([
  panel([[.954,.895,2.394,.006,.025],[.975,.876,2.431,.006,.030],scoopRows[0]]),
  roadsterRearScoop,
]);

// glTF duplicates vertices where normals have a hard edge. Weld by exact position
// just for finding parts: the rendered index and all vertex attributes stay intact.
function connectedParts(geometry) {
  const p=geometry.getAttribute('position'), index=geometry.index.array;
  const parent=Array.from({length:p.count},(_,i)=>i), seen=new Map();
  const get=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const join=(a,b)=>{parent[get(a)]=get(b);};
  for(let i=0;i<p.count;i++){
    const key=[p.getX(i),p.getY(i),p.getZ(i)].join(',');
    if(seen.has(key)) join(i,seen.get(key));
    else seen.set(key,i);
  }
  for(let i=0;i<index.length;i+=3){join(index[i],index[i+1]);join(index[i],index[i+2]);}
  const result=new Map();
  for(let i=0;i<p.count;i++){
    const k=get(i);
    if(!result.has(k)) result.set(k,[]);
    result.get(k).push(i);
  }
  return result.values();
}

const cache = new WeakMap();
const finishes = new WeakMap();
function reshapeDiffuser(source) {
  if (cache.has(source)) return cache.get(source);
  if (!source.index || !source.getAttribute('position') || !source.getAttribute('normal')) return undefined;
  const geometry=source.clone();
  const p=geometry.getAttribute('position'), originalNormal=source.getAttribute('normal');
  const color=new Float32Array(p.count*3), fixed=[];
  for(const component of connectedParts(source)){
    const coords=component.map(i=>[p.getX(i),p.getY(i),p.getZ(i)]);
    const nozzle=profile.authored.centers.some(([x,y,z])=>coords.every(([u,v,w])=>
      Math.abs(u-x)<.1 && Math.abs(v-y)<.105 && w<=z+.0001 && w>=z-.133));
    const floor=coords.every(([,y])=>y<.17);
    const cheek=coords.every(([x])=>x>.85)||coords.every(([x])=>x<-.85);
    const narrow=(Math.max(...coords.map(v=>v[0]))-Math.min(...coords.map(v=>v[0])))<.04;
    component.forEach((i,j)=>{
      const [x,y,z]=coords[j];
      let value=.45;
      if(nozzle){
        fixed.push(i);
        // Satin graphite bodies remain readable, and their exact lip and throat stay in place.
        value=.73;
      }else if(cheek){
        fixed.push(i);
        value=.48;
      }else{
        const lower=1-THREE.MathUtils.smoothstep(y,.15,.5);
        const edge=Math.min(1,Math.abs(x)/.95);
        const towardRear=THREE.MathUtils.smoothstep(z,2.24,2.44);
        const floorLift=Math.max(0,.26-y)*.58;
        const sweep=(floor ? .11 : narrow ? .045 : .024)*towardRear*lower;
        p.setXYZ(i,x*(1-(floor ? .15 : .085)*lower),y+floorLift+edge**4*.045*lower,z-sweep);
        value=floor ? .48 : narrow ? .46 : y>.55 ? .52 : .37;
      }
      color.fill(value,i*3,i*3+3);
    });
  }
  geometry.computeVertexNormals();
  const normal=geometry.getAttribute('normal');
  for(const i of fixed) normal.setXYZ(i,originalNormal.getX(i),originalNormal.getY(i),originalNormal.getZ(i));
  geometry.setAttribute('color',new THREE.BufferAttribute(color,3));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  cache.set(source,geometry);
  cache.set(geometry,geometry);
  return geometry;
}

export function refineAuthoredRoadsterRear(car) {
  const paint=car.getObjectByName('tail_panels'), diffuser=car.getObjectByName('diffuser');
  if(!paint?.isMesh||!diffuser?.isMesh||Array.isArray(diffuser.material)) return;
  const geometry=reshapeDiffuser(diffuser.geometry);
  if(!geometry) return;
  paint.geometry=authoredPaint;
  diffuser.geometry=geometry;
  if (diffuser.material.vertexColors) return;
  let finish=finishes.get(diffuser.material);
  if(!finish){
    finish=diffuser.material.clone();
    finish.vertexColors=true;
    finish.roughness=.74;
    finish.metalness=.12;
    finishes.set(diffuser.material,finish);
  }
  diffuser.material=finish;
}
