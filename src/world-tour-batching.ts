import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Static opaque meshes only: transparency and explicit render order depend on
// independent depth sorting. The batch must also preserve shadow/layer flags.
function canBatch(mesh: THREE.Mesh): boolean {
  const material = mesh.material;
  return !!mesh.geometry && !!material && !Array.isArray(material) &&
    !material.transparent && material.depthWrite &&
    mesh.renderOrder === 0 && !mesh.userData.ownGeometry &&
    !mesh.userData.dynamic && mesh.userData.static !== false &&
    !(mesh instanceof THREE.SkinnedMesh) &&
    !(mesh instanceof THREE.InstancedMesh && !!mesh.instanceColor) &&
    !(mesh.morphTargetInfluences?.length);
}
const appearanceKey = (mesh: THREE.Mesh): string =>
  [mesh.geometry.uuid, (mesh.material as THREE.Material).uuid,
    mesh.castShadow, mesh.receiveShadow, mesh.layers.mask, mesh.frustumCulled].join('|');
function preserveRenderState(batch: THREE.Mesh, source: THREE.Mesh): void {
  batch.castShadow = source.castShadow;
  batch.receiveShadow = source.receiveShadow;
  batch.layers.mask = source.layers.mask;
  batch.frustumCulled = source.frustumCulled;
}

// Large primitive batches can have very broad bounding spheres in a dense
// city. Partition only triangle-heavy meshes, leaving cheap boxes/rods in
// their normal cross-chunk pools. No geometry, material or LOD is removed.
const triangleHeavy = (mesh: THREE.Mesh): boolean =>
  (mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count) / 3 >= 64;
const spatialKey = (point: THREE.Vector3, cell: number): string =>
  [point.x, point.y, point.z].map(v => Math.floor(v / cell)).join(':');

// GPU-instancing equal-geometry + equal-material meshes preserves every
// triangle, normal and authored material. Every static 120 m chunk is batched
// once; during driving only the chunk parent transforms move.
export function batchStaticChunk(chunk: THREE.Group, minimumInstances = 3, cell = Infinity) {
  chunk.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(chunk.matrixWorld).invert();
  const groups = new Map<string, Array<THREE.Mesh<THREE.BufferGeometry, THREE.Material>>>();
  const center = new THREE.Vector3();
  chunk.traverse(object => {
    // Three.js Mesh flags are runtime sentinels (and Object3D does not declare them).
    if (!('isMesh' in object) || object.isMesh !== true ||
        ('isInstancedMesh' in object && object.isInstancedMesh === true)) return;
    const mesh = object as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    if(!canBatch(mesh))return;
    const spatial = Number.isFinite(cell) && cell > 0 && triangleHeavy(mesh)
      ? spatialKey(center.setFromMatrixPosition(mesh.matrixWorld).applyMatrix4(inverse), cell) : '';
    const key=appearanceKey(mesh)+'|'+spatial;
    const existing = groups.get(key);
    if (existing) existing.push(mesh);
    else groups.set(key, [mesh]);
  });
  let sourceMeshes=0,drawBatches=0;
  const reusableMatrix=new THREE.Matrix4();
  for(const meshes of groups.values()){
    if(meshes.length<minimumInstances)continue;
    const instances=new THREE.InstancedMesh(meshes[0].geometry,meshes[0].material,meshes.length);
    instances.name='scenery instance batch';
    preserveRenderState(instances,meshes[0]);
    instances.userData.batchCount=meshes.length;
    for(let i=0;i<meshes.length;i++){
      reusableMatrix.multiplyMatrices(inverse,meshes[i].matrixWorld);
      instances.setMatrixAt(i,reusableMatrix);
      const ancestor=meshes[i].parent;
      if(ancestor && 'isGroup' in ancestor && ancestor.isGroup === true) ancestor.userData.batched=true;
    }
    instances.instanceMatrix.needsUpdate=true;
    instances.computeBoundingSphere();
    chunk.add(instances);
    for(const mesh of meshes)mesh.removeFromParent();
    sourceMeshes+=meshes.length;
    drawBatches++;
  }
  return {sourceMeshes,drawBatches,trianglesPreserved:true};
}

// Pool static drawables from multiple 120m chunks by shared geometry/material.
// Only rebuild when the streamed set changes; keep the source tree for probes.
export function releaseStaticPool(pool: THREE.Group | null | undefined): void {
  if (!pool) return;
  for (const source of pool.userData.sources as THREE.Mesh[]) source.visible = true;
  for (const child of pool.children) if (child instanceof THREE.InstancedMesh) child.dispose();
  pool.removeFromParent();
}
type StaticPoolPartition = number | ((chunkIndex:number)=>number);
const staticPoolBucket = (index:number, partition:StaticPoolPartition) =>
  typeof partition==='function' ? partition(index)
    : Number.isFinite(partition)&&partition>0 ? Math.floor(index/partition) : 0;

// The first six 120m Taipei chunks are the open boulevard. After those,
// keep paired banks and stable bucket IDs for the winding urban streets.
export const taipeiOpeningPoolBucket = (index:number) =>
  index<6 ? Math.floor(index/3) : 2+Math.floor((index-6)/2);

export function poolStaticChunks(
  layer: THREE.Group,
  chunks: Iterable<THREE.Group>,
  previous: THREE.Group | null = null,
  maxChunkSpan:StaticPoolPartition = Number.POSITIVE_INFINITY,
  spatialCellOrRetain: number | boolean = Number.POSITIVE_INFINITY,
  keepUnchanged = false,
): THREE.Group {
  const cell = typeof spatialCellOrRetain==='number' ? spatialCellOrRetain : Infinity;
  const retainUnchanged = typeof spatialCellOrRetain==='boolean' ? spatialCellOrRetain : keepUnchanged;
  if(retainUnchanged)return reconcileStaticBuckets(layer,chunks,previous,maxChunkSpan,cell);
  releaseStaticPool(previous);
  layer.updateWorldMatrix(true, false);
  const inverse = layer.matrixWorld.clone().invert();
  const groups = new Map<string, THREE.Mesh[]>();
  let chunkOrdinal = 0;
  const center = new THREE.Vector3();
  for (const chunk of chunks) {
    const chunkIndex = Number.isInteger(chunk.userData.chunkIndex)
      ? chunk.userData.chunkIndex as number : chunkOrdinal;
    chunkOrdinal++;
    // Keep cross-chunk pools spatially bounded: a single far-reaching
    // InstancedMesh defeats per-chunk frustum culling on narrow viewports.
    const bucket = staticPoolBucket(chunkIndex,maxChunkSpan);
    chunk.updateWorldMatrix(true, true);
    chunk.traverse(object => {
      if (!('isMesh' in object) || object.isMesh !== true ||
          !object.visible || object.userData.ownGeometry) return;
      const mesh = object as THREE.Mesh;
      if (!canBatch(mesh)) return;
      let spatial = '';
      if (Number.isFinite(cell) && cell > 0 && triangleHeavy(mesh)) {
        // Use the actual occupied center, not the origin of an InstancedMesh
        // whose matrices already contain its absolute positions.
        if (mesh instanceof THREE.InstancedMesh) {
          if (!mesh.boundingSphere) mesh.computeBoundingSphere();
          center.copy(mesh.boundingSphere!.center);
        } else {
          if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
          center.copy(mesh.geometry.boundingSphere!.center);
        }
        spatial = spatialKey(center.applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse), cell);
      }
      const key = bucket + '|' + appearanceKey(mesh) + '|' + spatial;
      const list = groups.get(key);
      if (list) list.push(mesh);
      else groups.set(key, [mesh]);
    });
  }
  const pool = new THREE.Group();
  pool.name = 'World Tour shared draw batches';
  const sources: THREE.Mesh[] = [];
  let drawsSaved = 0;
  const instance = new THREE.Matrix4(), combined = new THREE.Matrix4(), local = new THREE.Matrix4();
  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue; // A lone source gains nothing.
    const total = meshes.reduce((n, mesh) =>
      n + (mesh instanceof THREE.InstancedMesh ? mesh.count : 1), 0);
    if (!total) continue;
    const first = meshes[0];
    const batch = new THREE.InstancedMesh(first.geometry, first.material, total);
    batch.name = 'scenery shared GPU batch';
    preserveRenderState(batch,first);
    let at = 0;
    for (const mesh of meshes) {
      local.multiplyMatrices(inverse,mesh.matrixWorld);
      const count = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
      for (let i = 0; i < count; i++) {
        if (mesh instanceof THREE.InstancedMesh) mesh.getMatrixAt(i, instance);
        else instance.identity();
        batch.setMatrixAt(at++, combined.multiplyMatrices(local, instance));
      }
      mesh.visible = false;
      sources.push(mesh);
    }
    batch.instanceMatrix.needsUpdate = true;
    batch.computeBoundingSphere();
    pool.add(batch);
    drawsSaved += meshes.length - 1;
  }
  pool.userData.sources = sources;
  pool.userData.drawsSaved = drawsSaved;
  layer.add(pool);
  return pool;
}

type PoolBucket = {
  chunks: THREE.Group[]; sources: THREE.Mesh[];
  batches: THREE.InstancedMesh[]; drawsSaved: number;
};
type RetainedBuckets = { span:StaticPoolPartition; cell:number; buckets:Map<number,PoolBucket> };

/** Preserve GPU instance buffers and hidden sources while the same immutable chunks remain neighbours. */
function reconcileStaticBuckets(layer:THREE.Group,chunks:Iterable<THREE.Group>,previous:THREE.Group|null,span:StaticPoolPartition,cell:number):THREE.Group{
  const old=previous?.userData.retainedBuckets as RetainedBuckets|undefined;
  const compatible=previous?.parent===layer&&old?.span===span&&old.cell===cell ? old : undefined;
  if(!compatible)releaseStaticPool(previous);
  const desired=new Map<number,THREE.Group[]>();
  let ordinal=0;
  for(const chunk of chunks){
    const index=Number.isInteger(chunk.userData.chunkIndex) ? chunk.userData.chunkIndex as number : ordinal;
    const bucket=staticPoolBucket(index,span);
    const neighbours=desired.get(bucket)??[];
    neighbours.push(chunk);desired.set(bucket,neighbours);
    ordinal++;
  }

  const kept=new Map<number,PoolBucket>();
  for(const [bucket,previousBucket] of compatible?.buckets??[]){
    const neighbours=desired.get(bucket);
    if(neighbours?.length===previousBucket.chunks.length&&neighbours.every((c,i)=>c===previousBucket.chunks[i])){
      kept.set(bucket,previousBucket);
    }else{
      for(const source of previousBucket.sources)source.visible=true;
      for(const batch of previousBucket.batches){batch.removeFromParent();batch.dispose();}
    }
  }

  const pool=new THREE.Group(), sources:THREE.Mesh[]=[], buckets=new Map<number,PoolBucket>();
  pool.name='World Tour shared draw batches';
  let drawsSaved=0;
  for(const [bucket,neighbours] of desired){
    let row=kept.get(bucket);
    if(!row){
      const partial=poolStaticChunks(layer,neighbours,null,Infinity,cell);
      row={chunks:neighbours,sources:partial.userData.sources as THREE.Mesh[],
        batches:partial.children.filter(c=>c instanceof THREE.InstancedMesh),
        drawsSaved:partial.userData.drawsSaved as number};
      partial.removeFromParent();
    }
    for(const batch of row.batches)pool.add(batch);
    sources.push(...row.sources);drawsSaved+=row.drawsSaved;buckets.set(bucket,row);
  }
  if(compatible&&previous){
    previous.removeFromParent();
    previous.userData.sources=[];
    delete previous.userData.retainedBuckets;
  }
  pool.userData.sources=sources;
  pool.userData.drawsSaved=drawsSaved;
  pool.userData.retainedBuckets={span,cell,buckets} satisfies RetainedBuckets;
  layer.add(pool);
  return pool;
}

// Static merge for one authored object (a landmark): equal-appearance meshes
// become one mesh whose vertices are baked into the root's local space. The
// world-space vertex set, materials and flags stay identical, so vertex-based
// framing/inspection and raycasts see the same silhouette. Mirrored meshes are
// skipped (baking a negative determinant would flip face winding).
// reuseSource: the first source mesh carries the merged geometry instead of a new Mesh, so no Object3D id
// is consumed and objects created later (rival flame flicker phase = car.id * 1.7) keep their ids.
export function mergeStaticMeshes(root: THREE.Object3D, minimumMeshes = 2, reuseSource = false): number {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert(), local = new THREE.Matrix4();
  const groups = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]>();
  root.traverse(object => {
    if (!('isMesh' in object) || object.isMesh !== true || 'isInstancedMesh' in object) return;
    const mesh = object as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    if (!canBatch(mesh) || mesh.matrixWorld.determinant() <= 0) return;
    const key = appearanceKey(mesh).replace(mesh.geometry.uuid, mesh.geometry.index ? 'indexed' : 'plain');
    const list = groups.get(key);
    if (list) list.push(mesh); else groups.set(key, [mesh]);
  });
  let removed = 0;
  for (const meshes of groups.values()) {
    if (meshes.length < minimumMeshes) continue;
    const baked = meshes.map(mesh => mesh.geometry.clone().applyMatrix4(local.multiplyMatrices(inverse, mesh.matrixWorld)));
    const geometry = mergeGeometries(baked);
    for (const part of baked) part.dispose();
    if (!geometry) continue; // Incompatible attribute sets stay as separate draws.
    const merged = reuseSource ? meshes[0] : new THREE.Mesh(geometry, meshes[0].material);
    if (reuseSource) {
      merged.removeFromParent();
      merged.geometry = geometry; // the source's own geometry is left undisposed, like the other sources
      merged.position.set(0, 0, 0); merged.quaternion.identity(); merged.scale.set(1, 1, 1);
    }
    merged.name = 'static merged mesh';
    preserveRenderState(merged, meshes[0]);
    merged.userData.ownGeometry = true;
    merged.userData.mergedCount = meshes.length;
    root.add(merged);
    for (const mesh of meshes) if (mesh !== merged) mesh.removeFromParent();
    removed += meshes.length - 1;
  }
  return removed;
}

/** Evict only buffers owned by this streamed chunk, never shared models or materials. */
export function releaseStaticChunk(node: THREE.Object3D): void {
  node.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    if (object.userData.ownGeometry) object.geometry.dispose();
    if (object instanceof THREE.InstancedMesh && object.userData.batchCount) object.dispose();
  });
  node.removeFromParent();
}
