// The hidden sample of everything a World Tour track streams, so each shader variant compiles before racing starts
// (.claude/rules/performance-review.md "Shaders compile at first draw"). A streamed material with a new program
// variant adds its sample here.
import { Group, type MeshStandardMaterial, type Object3D } from 'three';
import { tokyoRoadDecalMesh } from './tokyo-road-decals.ts';
import { tokyoRoadMarkingMesh } from './tokyo-road-markings.ts';
import { DETAIL_KINDS, SCENERY_CHUNK_METRES, SCENERY_KINDS } from './world-tour-scenery.js';
import { batchStaticChunk } from './world-tour-batching.ts';
import { skipHiddenMatrixWork } from './scene-matrix-culling.ts';

interface SceneryKit {
  build(id: string, kind: string, size?:number, detailedStaticProp?:boolean): Object3D;
  terrain(id: string, chunk: number, low?: boolean, endless?: boolean, streets?: string | null): Object3D | null;
  warmCoastalRetaining?(earth:Object3D):void;
}
interface TunnelKit {
  buildChunk(id: string, chunk: number, sections: { type: string; from: number; to: number }[]): Object3D;
  plainSamples(id: string): Object3D[];
}

export function buildShaderRack(id: string, kit: SceneryKit, tunnelKit: TunnelKit, decals: MeshStandardMaterial | null = null,
  paint: MeshStandardMaterial | null = null, mount?: { parent: Group; extra?: Object3D }): Group {
  const sample = new Group();
  if (id === 'taipei') skipHiddenMatrixWork(sample); // Warmup still reveals all variants in its pre-render.
  sample.name = 'shader rack ' + id;
  sample.visible = false;
  const kinds: string[] = [...(SCENERY_KINDS as Record<string, string[]>)[id]!,
    ...(DETAIL_KINDS as Record<string, string[]>)[id]!];
  const build=(kind:string)=>kit.build(id,kind,1,id==='cosmic'&&(kind==='habitat'||kind==='solar-panel'));
  for (const kind of kinds) for (let i = 0; i < 3; i++) sample.add(build(kind));
  const earth = kit.terrain(id, 0);
  if (earth) {
    if(id==='coastal')kit.warmCoastalRetaining?.(earth);
    sample.add(earth);
  }
  const streets = id === 'tokyo' && kit.terrain(id, 0, false, false, 'medium');
  if (streets) sample.add(streets);
  const marks = id === 'tokyo' && decals && tokyoRoadDecalMesh(decals, 0, SCENERY_CHUNK_METRES * 4); // the chunk meshes' program
  if (marks) sample.add(marks);
  const stencils = id === 'tokyo' && paint && tokyoRoadMarkingMesh(paint, 600, 840);
  if (stencils) sample.add(stencils);
  const tunnelStyles = id === 'cosmic' ? ['boost-tunnel'] : ['tunnel', 'tunnel', 'tunnel', 'boost-tunnel'];
  sample.add(tunnelKit.buildChunk(id, 0, tunnelStyles.map(type => ({ type, from: 0, to: SCENERY_CHUNK_METRES }))));
  batchStaticChunk(sample);
  // Plain variants, as in a chunk with under three copies.
  for (const kind of kinds) sample.add(build(kind));
  for (const plain of tunnelKit.plainSamples(id)) sample.add(plain);
  if (mount?.extra) sample.add(mount.extra);
  mount?.parent.add(sample);
  return sample;
}
