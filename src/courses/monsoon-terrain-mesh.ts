import * as THREE from 'three';
import { dressMonsoonGorge } from './monsoon-gorge.ts';
import { appendMonsoonCourtyardApproach } from './monsoon-courtyard-approach.ts';
import { appendMonsoonCourtyardAshlar, hasMonsoonCourtyardAshlar } from './monsoon-courtyard-ashlar.ts';
import { appendMonsoonCourtyardStair, hasMonsoonCourtyardStair } from './monsoon-courtyard-stair.ts';
import { appendMonsoonEntryFigRoots } from './monsoon-entry-fig.ts';
import { dressMonsoonEntry } from './monsoon-entry-dressing.ts';
import { appendMonsoonEntryUnderstory } from './monsoon-entry-understory.ts';
import { appendMonsoonEntryRetainingWall } from './monsoon-entry-retaining-wall.ts';
import { appendMonsoonEntryPortals } from './monsoon-entry-portals.ts';
import { dressMonsoonRidge, hasMonsoonRidgeMortar } from './monsoon-ridge-dressing.ts';
import { appendMonsoonVergeDrain } from './monsoon-verge-drain.ts';
import { appendMonsoonSkybridgeOutcrops } from './monsoon-skybridge-outcrops.ts';
import { monsoonTerrainOffset, sampleMonsoonRoute } from './monsoon-ruins.ts';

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
  dressMonsoonGorge(from, to, side, positions, colors, indices);
  const skybridgeOutcrops=appendMonsoonSkybridgeOutcrops(from,to,side,positions,colors,indices);
  if(skybridgeOutcrops)geometry.userData.skybridgeOutcrops=skybridgeOutcrops;
  if (drainage) {
    const first = indices.length;
    appendMonsoonVergeDrain(from, to, side, positions, colors, indices);
    const stair=appendMonsoonCourtyardStair(from,to,side,positions,colors,indices,earthy);
    if(stair)geometry.userData.courtyardStairs=[stair];
    const accentFirst=indices.length;
    const entryWall=appendMonsoonEntryRetainingWall(from,to,side,positions,colors,indices,earthy);
    if(entryWall.length)geometry.userData.entryRetainingWall=entryWall;
    const understory=appendMonsoonEntryUnderstory(from,to,side,positions,colors,indices,earthy);
    if(understory.length)geometry.userData.entryUnderstory=understory;
    const approach=appendMonsoonCourtyardApproach(from,to,side,positions,colors,indices,earthy);
    if(approach.length)geometry.userData.courtyardApproach=approach;
    if (indices.length > accentFirst) geometry.userData.accentFirstIndex = accentFirst;
    if (indices.length > first) geometry.userData.drainFirstIndex = first;
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  if (mortar) {
    const packed = new Uint16Array(positions.length/3*2);
    packed.set(mortar); // non-wall vertices remain zero
    geometry.setAttribute('monsoonRidgeMortar', new THREE.Uint16BufferAttribute(packed, 2, true));
  }
  if (hasMonsoonCourtyardAshlar(from,to) || hasMonsoonCourtyardStair(from,to)) {
    const stone=new Uint8Array(positions.length/3);
    for(const range of courtyard)stone.fill(255,range.firstVertex,range.firstVertex+range.vertices);
    for(const range of geometry.userData.courtyardStairs??[])stone.fill(224,range.firstVertex,range.firstVertex+range.vertices);
    geometry.setAttribute('monsoonCourtyardWeathering',new THREE.Uint8BufferAttribute(stone,1,true));
  }
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'monsoon-jungle-river-valley-terrain';
  mesh.receiveShadow = true;
  return mesh;
}
export function setMonsoonDrainQuality(terrain: readonly THREE.Mesh[], include: boolean, near = true) {
  for (const { geometry } of terrain) {
    const first = geometry.userData.drainFirstIndex;
    if (first === undefined) continue;
    const count = include ? (near ? Infinity : (geometry.userData.accentFirstIndex ?? Infinity)) : first;
    if (geometry.drawRange.count !== count) geometry.setDrawRange(0, count);
  }
}
