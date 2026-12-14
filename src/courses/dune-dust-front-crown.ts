import * as THREE from 'three';

const edge=THREE.MathUtils.smoothstep;

/** Trim the isolated sharp crown in the two dust-front tiles using world space. */
export function dustFrontCrownEdit(g:THREE.BufferGeometry,x:number,z:number) {
  return cacheCrownHeight(g,x,z,(wx,wz,y)=>{
    const cut=edge(wx,166,177)*(1-edge(wx,195,207))
      *edge(wz,-382,-371)*(1-edge(wz,-355,-345));
    if(cut<=0||y<=51)return y;
    const crown=53.4+.083*(wx-184)-.035*(wz+360);
    return y-Math.max(0,y-crown)*cut;
  });
}

/** An asymmetric weathered step on the existing right basin crown. Keep its
 * apron and adjacent ridge intact; this changes no boundary vertex. */
export function basinCrownStepEdit(g:THREE.BufferGeometry,x:number,z:number) {
  if(x!==288||z!==-5856)return undefined;
  return cacheCrownHeight(g,x,z,(wx,wz,y)=>{
    if(wx<=248||wx>=296||wz<=-5824||wz>=-5776||y<=43)return y;
    const lobe=wx+.24*(wz+5800);
    const inner=edge(lobe,249,266)*(1-edge(lobe,276,296));
    const along=edge(wz,-5824,-5810)*(1-edge(wz,-5792,-5776));
    const bench=46.5+.067*(wx-268)-.043*(wz+5800);
    return y-Math.min(9,Math.max(0,y-bench))*inner*along;
  });
}

/** Cache only differing values and keep the same position and normal buffers. */
function cacheCrownHeight(g:THREE.BufferGeometry,x:number,z:number,
  finish:(wx:number,wz:number,y:number)=>number) {
  const p=g.attributes.position as THREE.BufferAttribute,n=g.attributes.normal as THREE.BufferAttribute;
  const edits:{i:number;a:number;b:number}[]=[];
  for(let i=0;i<p.count;i++){
    const y=p.getY(i), b=Math.fround(finish(x+p.getX(i),z+p.getZ(i),y));
    if(y!==b){edits.push({i,a:y,b});p.setY(i,b);}
  }
  if(!edits.length)return undefined;
  const normal=n.array.slice();
  g.computeVertexNormals();
  const changed:number[]=[],normals:number[]=[],stock:number[]=[];
  for(let i=0;i<n.array.length;i++)if(normal[i]!==n.array[i]){
    changed.push(i);normals.push(n.array[i]!);stock.push(normal[i]!);
  }
  edits.forEach(({i,a})=>p.setY(i,a));n.array.set(normal);
  const pending=(attribute:THREE.BufferAttribute,start:number,count:number)=>{
    // More than one mode change can precede the next render. The same
    // range still contains the newest data, so don't pile up uploads.
    if(!attribute.updateRanges.some(r=>r.start===start&&r.count===count))
      attribute.addUpdateRange(start,count);
  };
  return (rich:boolean)=>{
    edits.forEach(({i,a,b})=>p.setY(i,rich?b:a));
    for(let j=0;j<changed.length;j++)n.array[changed[j]!]=(rich?normals:stock)[j]!;
    pending(p,edits[0]!.i*3+1,(edits.at(-1)!.i-edits[0]!.i)*3+1);
    if(changed.length)pending(n,changed[0]!,changed.at(-1)!-changed[0]!+1);
    p.needsUpdate=n.needsUpdate=true;
  };
}

