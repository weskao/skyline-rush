import * as THREE from 'three';

/** Trim the isolated sharp crown directly in the two owning dust-front tiles.
 * Same world-space cut on duplicate boundary vertices; no shader or new draw.
 * Cache only the differing scalar values and reuse the original GPU attributes. */
export function dustFrontCrownEdit(g:THREE.BufferGeometry,x:number,z:number) {
  const edge=THREE.MathUtils.smoothstep,p=g.attributes.position as THREE.BufferAttribute;
  const n=g.attributes.normal as THREE.BufferAttribute;
  const edits:{i:number;a:number;b:number}[]=[];
  for(let i=0;i<p.count;i++){
    const wx=x+p.getX(i),wz=z+p.getZ(i),y=p.getY(i);
    const cut=edge(wx,166,177)*(1-edge(wx,195,207))
      *edge(wz,-382,-371)*(1-edge(wz,-355,-345));
    if(cut<=0||y<=51)continue;
    const crown=53.4+.083*(wx-184)-.035*(wz+360);
    const b=Math.fround(y-Math.max(0,y-crown)*cut);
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

