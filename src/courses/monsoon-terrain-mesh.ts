import * as THREE from 'three';
import { dressMonsoonGorge, includesMonsoonGorgeBacking, monsoonFallsYaw } from './monsoon-gorge.ts';
import { appendMonsoonCourtyardApproach } from './monsoon-courtyard-approach.ts';
import { appendMonsoonCourtyardAshlar, hasMonsoonCourtyardAshlar } from './monsoon-courtyard-ashlar.ts';
import { appendMonsoonCourtyardStair, hasMonsoonCourtyardStair } from './monsoon-courtyard-stair.ts';
import { appendMonsoonEntryFigRoots, appendMonsoonEntryFigRunners } from './monsoon-entry-fig.ts';
import { appendMonsoonBankSkirt } from './monsoon-bank-skirt.ts';
import { appendMonsoonEntrySlabs } from './monsoon-entry-slabs.ts';
import { dressMonsoonEntry } from './monsoon-entry-dressing.ts';
import { appendMonsoonEntryRelief } from './monsoon-entry-relief.ts';
import { appendMonsoonEntryUnderstory, appendMonsoonTerminalUnderstory } from './monsoon-entry-understory.ts';
import { appendMonsoonEntryRetainingWall, hasMonsoonEntryRetainingWall, monsoonEntryWallWeathering } from './monsoon-entry-retaining-wall.ts';
import { appendMonsoonEntryPortals } from './monsoon-entry-portals.ts';
import { dressMonsoonRidge, hasMonsoonRidgeMortar } from './monsoon-ridge-dressing.ts';
import { appendMonsoonVergeDrain } from './monsoon-verge-drain.ts';
import { appendMonsoonSkybridgeOutcrops } from './monsoon-skybridge-outcrops.ts';
import { monsoonTerrainOffset, sampleMonsoonRoute } from './monsoon-ruins.ts';

// Existing basalt batch only. Keep basin contact, all three water sheets,
// crest lip meshes, the opposite face, foot, UV/material and Low untouched.
const dryGorgeEdges=new WeakMap<THREE.BufferGeometry,(show:boolean)=>void>();
function rememberDryGorgeEdge(g:THREE.BufferGeometry,first:number,count:number) {
  const rows=7,width=10,sheet=rows*width;
  if(count!==sheet*2)return; // do not reinterpret an updated owner mesh
  const p=g.attributes.position as THREE.BufferAttribute,n=g.attributes.normal as THREE.BufferAttribute;
  const yaw=monsoonFallsYaw(),c=Math.cos(yaw),s=Math.sin(yaw);
  const shape=[
    [1.0,.4,-.2,1.25],[.9,.1,-.9,2.0],[2.9,1.4,-.35,3.5],[1.9,.5,-1.15,2.3],[3.6,3.0,-.45,4.9],
  ] as const; // cut across, lower, front ripple, back bevel, for existing upper rows
  const points:{i:number;original:readonly [number,number,number];cut:readonly [number,number,number]}[]=[];
  for(const back of [false,true])for(const [r,[dx,dy,front,rear]] of shape.entries()){
    const i=first+(back?sheet:0)+(r+2)*width+width-1,dz=back?rear:front;
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const cut=[x-dx*c+dz*s,y-dy,z+dx*s+dz*c] as const;
    points.push({i,original:[x,y,z],cut});p.setXYZ(i,...cut);
  }
  const plain=n.array.slice();
  g.computeVertexNormals();
  const shade:{i:number;a:number;b:number}[]=[];
  for(let i=0;i<n.array.length;i++)if(plain[i]!==n.array[i])shade.push({i,a:plain[i]!,b:n.array[i]!});
  for(const {i,original} of points)p.setXYZ(i,...original);
  n.array.set(plain);
  const record=(a:THREE.BufferAttribute,start:number,count:number)=>{
    if(!a.updateRanges.some(r=>r.start===start&&r.count===count))a.addUpdateRange(start,count);
  };
  let visible=false;
  dryGorgeEdges.set(g,show=>{
    if(show===visible)return;
    visible=show;
    for(const {i,original,cut} of points)p.setXYZ(i,...(show?cut:original));
    for(const {i,a,b} of shade)n.array[i]=show?b:a;
    record(p,points[0]!.i*3,((points.at(-1)!.i-points[0]!.i)+1)*3);
    if(shade.length)record(n,shade[0]!.i,shade.at(-1)!.i-shade[0]!.i+1);
    p.needsUpdate=n.needsUpdate=true;
  });
}

export function monsoonTerrainMesh(from: number, to: number, side: -1 | 1,
  material: THREE.Material, palette: { mud: string; jungle: string }, drainage: boolean): THREE.Mesh {
  const rows = Math.ceil((to - from) / 15), columns = 9;
  const positions: number[] = [], indices: number[] = [], colors: number[] = [];
  const mortar = hasMonsoonRidgeMortar(from,to) ? [] as number[] : undefined;
  const earthy = new THREE.Color(palette.mud);
  const foliage = new THREE.Color(palette.jungle);
  for (let row = 0; row <= rows; row++) {
    const s = from + (to - from) * row / rows;
    const { point, right } = sampleMonsoonRoute('ground', s);
    for (let col = 0; col <= columns; col++) {
      const d = 13.5 + col * 19;
      const y = point[1] + monsoonTerrainOffset(s, d * side);
      positions.push(point[0] + right[0] * d * side, y, point[2] + right[2] * d * side);
      const mix = Math.max(0, Math.min(1, .22 + col / columns * .64 + .13 * Math.sin(s / 66 + col)));
      const color = earthy.clone().lerp(foliage, mix);
      colors.push(color.r, color.g, color.b);
      // Unused Y on non-wall vertices encodes the shoulder coordinate in the
      // last wall's actual left-bank span. No new attribute or surface.
      if (mortar && col===0 && side===-1 && s>=12112 && s<=12480)
        mortar[(positions.length/3-1)*2+1]=65535;
      if (row < rows && col < columns) {
        const j = row * (columns + 1) + col;
        indices.push(j, j + columns + 1, j + 1, j + 1, j + columns + 1, j + columns + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  dressMonsoonEntry(from, to, side, positions, colors, indices);
  const fig=appendMonsoonEntryFigRoots(from,to,side,positions,colors,indices,earthy);
  if(fig)geometry.userData.entryFigRoots=fig;
  const portals=appendMonsoonEntryPortals(from,to,side,positions,colors,indices);
  if(portals.length)geometry.userData.monsoonPortalSurfaces=portals;
  const courtyard=appendMonsoonCourtyardAshlar(from,to,side,positions,colors,indices,earthy);
  if(courtyard.length)geometry.userData.courtyardAshlar=courtyard;
  dressMonsoonRidge(from, to, side, positions, colors, indices, mortar);
  const gorgeStart=positions.length/3;
  dressMonsoonGorge(from, to, side, positions, colors, indices);
  const gorgeCount=positions.length/3-gorgeStart;
  const skybridgeOutcrops=appendMonsoonSkybridgeOutcrops(from,to,side,positions,colors,indices);
  if(skybridgeOutcrops)geometry.userData.skybridgeOutcrops=skybridgeOutcrops;
  const weatheredWall:number[]=[];
  if (drainage) {
    const first = indices.length;
    appendMonsoonVergeDrain(from, to, side, positions, colors, indices);
    const stair=appendMonsoonCourtyardStair(from,to,side,positions,colors,indices,earthy);
    if(stair)geometry.userData.courtyardStairs=[stair];
    const skirt=appendMonsoonBankSkirt(from,to,side,positions,colors,indices,earthy);
    if(skirt)geometry.userData.bankSkirt=skirt;
    const accentFirst=indices.length;
    const entryWall=appendMonsoonEntryRetainingWall(from,to,side,positions,colors,indices,earthy,weatheredWall);
    if(entryWall.length)geometry.userData.entryRetainingWall=entryWall;
    const understory=appendMonsoonEntryUnderstory(from,to,side,positions,colors,indices,earthy);
    if(understory.length)geometry.userData.entryUnderstory=understory;
    const approach=appendMonsoonCourtyardApproach(from,to,side,positions,colors,indices,earthy);
    if(approach.length)geometry.userData.courtyardApproach=approach;
    const terminalLeaf=appendMonsoonTerminalUnderstory(from,to,side,positions,colors,indices,earthy);
    if(terminalLeaf.length)geometry.userData.terminalFoldedLeaf=terminalLeaf;
    const relief=appendMonsoonEntryRelief(from,to,side,positions,colors,indices);
    if(relief.length)geometry.userData.entryRelief=relief;
    const slabs=appendMonsoonEntrySlabs(from,to,side,positions,colors,indices,earthy);
    if(slabs.length)geometry.userData.entrySlabs=slabs;
    const runners=appendMonsoonEntryFigRunners(from,to,side,positions,colors,indices,earthy);
    if(runners)geometry.userData.entryFigRunners=runners;
    if (indices.length > accentFirst) geometry.userData.accentFirstIndex = accentFirst;
    if (indices.length > first) geometry.userData.drainFirstIndex = first;
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  if(includesMonsoonGorgeBacking(from,to)){
    // Both banks use this material. Only the original appended backing gets the mask.
    const rock=new Uint8Array(positions.length/3);
    rock.fill(255,gorgeStart,gorgeStart+gorgeCount);
    geometry.setAttribute('monsoonGorgeRock',new THREE.Uint8BufferAttribute(rock,1,true));
  }
  if (mortar) {
    const packed = new Uint16Array(positions.length/3*2);
    packed.set(mortar); // non-wall vertices remain zero
    geometry.setAttribute('monsoonRidgeMortar', new THREE.Uint16BufferAttribute(packed, 2, true));
  }
  if (hasMonsoonCourtyardAshlar(from,to) || hasMonsoonCourtyardStair(from,to)
      || (drainage && hasMonsoonEntryRetainingWall(from,to))) {
    const stone=new Uint8Array(positions.length/3);
    for(const range of courtyard){
      const end=range.firstVertex+range.vertices;
      const nearFoot=range.station===5184||range.station===5229;
      stone.fill(nearFoot?245:255,range.firstVertex,end);
      if(!nearFoot)continue;
      // Each stone is four side quads followed by its cap. Tag only the actual lower side vertices.
      for(let block=range.firstVertex;block<end;block+=20)
        for(let face=block;face<block+16;face+=4)stone.fill(236,face,face+2);
    }
    for(const range of geometry.userData.courtyardStairs??[]){
      stone.fill(224,range.firstVertex,range.firstVertex+range.vertices);
      // Seven broken jamb/lintel blocks follow the stair treads in this batch.
      stone.fill(250,range.firstVertex+20*range.treadCount,range.firstVertex+range.vertices);
      // Twenty vertices per step block. Only the lower pair of its road-facing quad
      // grades toward a contact shadow; pillars, tread tops, and masonry retain their tags.
      for(let i=0;i<range.treadCount;i++){
        const foot=range.firstVertex+20*i+12;
        stone.fill(148,foot,foot+2);
      }
    }
    // A disjoint tag in the original stone mask; no new texture or draw.
    for(const vertex of weatheredWall)stone[vertex]=monsoonEntryWallWeathering;
    geometry.setAttribute('monsoonCourtyardWeathering',new THREE.Uint8BufferAttribute(stone,1,true));
  }
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  if(gorgeCount)rememberDryGorgeEdge(geometry,gorgeStart,gorgeCount);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'monsoon-jungle-river-valley-terrain';
  mesh.receiveShadow = true;
  return mesh;
}
export function setMonsoonDrainQuality(terrain: readonly THREE.Mesh[], include: boolean, near = true) {
  for (const { geometry } of terrain) {
    dryGorgeEdges.get(geometry)?.(include);
    const first = geometry.userData.drainFirstIndex;
    if (first === undefined) continue;
    const count = include ? (near ? Infinity : (geometry.userData.accentFirstIndex ?? Infinity)) : first;
    if (geometry.drawRange.count !== count) geometry.setDrawRange(0, count);
  }
}
