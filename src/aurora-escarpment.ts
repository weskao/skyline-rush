import * as THREE from 'three';
import { createAuroraGallery } from './aurora-gallery.ts';
import { putInstance } from './geometry.ts';
import type { ClassicRoad } from './classic-road-routes.ts';
import { profileLength } from './track-profile-road.ts';
import type { VfxQuality } from './vfx-settings.ts';

const BAY = 60, LAKE_END = 1990, CAPACITY = 20, LENGTH = profileLength('aurora');
const PROFILE = [[.92,-.25], [.82,.04], [.64,.14], [.46,.53], [.24,.69], [.14,.93],
  [-.18,1.02], [-.42,.81], [-.78,.43], [-.97,-.25]];
const ROCK = new THREE.Color('#40505e'), SNOW = new THREE.Color('#c0d2df');
const tint = new THREE.Color();

export function createAuroraShelfGeometry() {
  const xyz: number[] = [], rgb: number[] = [], ix: number[] = [];
  const rows = [-1, -.62, -.19, .33, .74, 1];
  for (const [row, z] of rows.entries()) {
    const shoulder = row === 0 || row === rows.length - 1 ? .38 : 1;
    for (let i = 0; i < PROFILE.length; i++) {
      const [x,y] = PROFILE[i];
      const shape = 1 + Math.sin(row*1.71+i*1.07)*.09;
      xyz.push(x*shape, y < 0 ? y : y*shoulder*shape, z + Math.sin(i*.8+row)*.035);
      const snow = i < 2 ? .6 : i < 6 ? .12 + .18 * ((i + row) % 2) : .77 + .1 * ((i + row) % 2);
      tint.copy(ROCK).lerp(SNOW, snow).multiplyScalar(.85+.19*shape);
      rgb.push(tint.r, tint.g, tint.b);
      if (row && i) {
        const a = (row-1)*PROFILE.length+i-1, b = a+PROFILE.length;
        ix.push(a,a+1,b,a+1,b+1,b);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(rgb,3));
  geometry.setIndex(ix);
  geometry.computeVertexNormals();
  return geometry;
}

/** Replaces the generic cone cliff batch for the finite Aurora route. */
export function createAuroraEscarpment(scene: THREE.Scene) {
  const gallery=createAuroraGallery(scene);
  let mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | undefined;
  let lastRoute: ClassicRoad | undefined, lastBay = NaN, lastCount = 0;
  return {
    update(route: ClassicRoad, distance: number, quality: VfxQuality): void {
      gallery.update(route,distance);
      if (!route.elevation) return;
      if (!mesh) {
        mesh = new THREE.InstancedMesh(createAuroraShelfGeometry(),
          new THREE.MeshStandardMaterial({vertexColors:true, roughness: .96, flatShading:true}), CAPACITY);
        mesh.name = 'Aurora snow-layered escarpment';
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = false;
        scene.add(mesh);
      }
      const sector = Math.max(0,Math.floor(distance/BAY)-2);
      const budget = quality === 'low' ? 10 : quality === 'medium' ? 16 : CAPACITY;
      const count = Math.min(budget,Math.max(0,Math.floor(LENGTH/BAY)-sector+1));
      const [x,z] = route.point(distance);
      mesh.position.set(-x,-route.elevation(distance),-z);
      mesh.visible = true;
      if (route === lastRoute && sector === lastBay && count === lastCount) return;
      lastRoute = route; lastBay = sector; lastCount = count;
      mesh.count = count;
      for (let i = 0; i < count; i++) {
        const bay = sector + i, s = bay*BAY;
        const side = s < LAKE_END || bay % 4 < 2 ? -1 : 1;
        const seed = Math.abs(bay*17);
        const [rx,rz] = route.point(s, side*(38 + seed%8));
        putInstance(mesh,i,rx,route.elevation(s)-3.1,rz,9 + seed%6,12 + seed%14,35 + seed%7,
          -route.heading(s)+(side>0?Math.PI:0));
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    hide(): void { gallery.hide(); if (mesh) mesh.visible = false; },
    dispose(): void {
      gallery.dispose();
      if (!mesh) return;
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
      mesh = undefined;
    },
  };
}

/** Select the authored shelf batch or retain the stock cliff look on the other courses. */
export function updateClassicCliffs(
  legacy: THREE.InstancedMesh,
  aurora: ReturnType<typeof createAuroraEscarpment>,
  id: string, route: ClassicRoad, distance: number, quality: VfxQuality, finite: boolean,
  position: (s:number,x:number,y:number,origin:number)=>number[],
  backdropOffset: (s:number,lateral:number)=>number,
): void {
  const bespoke = id === 'aurora' && finite;
  if (bespoke) aurora.update(route,distance,quality); else aurora.hide();
  legacy.visible = id === 'canyon' || (id === 'aurora' && !bespoke);
  if (!legacy.visible) return;
  legacy.count = quality === 'low' ? 20 : 40;
  for (let i=0;i<legacy.count;i++) {
    const s = Math.floor(distance/75)*75+Math.floor(i/2)*75;
    const lane = (i%2 ? 1 : -1)*(38+i%4*10);
    const [x,y,z] = position(s,backdropOffset(s,lane),15,distance);
    putInstance(legacy,i,x,y,z,28,50+i%5*10,40,i);
  }
  legacy.instanceMatrix.needsUpdate = true;
}
