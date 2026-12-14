import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, type Object3D } from 'three';

/** Draw the still-inspectable authored dashes from one batch, using the same chunk visibility window. */
export function createStormlineLaneGuideBatch(chunks: readonly { group: Object3D }[]) {
  const pieces = chunks.flatMap(({group}) => group.children.flatMap(o => {
    if (!(o instanceof Mesh) || !o.name.startsWith('stormline:lane-guides:')) return [];
    const index = o.geometry.index;
    return index ? [{group,source:o,index,first:0,visible:false}] : [];
  }));
  if (!pieces.length) return;
  const floats = pieces.reduce((n,p)=>n+p.source.geometry.attributes.position.array.length,0);
  const xyz = new Float32Array(floats), normals = new Float32Array(floats);
  let count = 0, offset = 0;
  for (const piece of pieces) {
    const {attributes} = piece.source.geometry;
    piece.first = offset / 3;
    xyz.set(attributes.position.array,offset);
    normals.set(attributes.normal.array,offset);
    offset += attributes.position.array.length;
    count += piece.index.count;
    piece.source.visible = false;
  }
  const indices = new (xyz.length / 3 > 65535 ? Uint32Array : Uint16Array)(count);
  const index = new BufferAttribute(indices,1).setUsage(DynamicDrawUsage);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(xyz,3));
  geometry.setAttribute('normal', new BufferAttribute(normals,3));
  geometry.setIndex(index);
  geometry.setDrawRange(0,0);
  const mesh = new Mesh(geometry,pieces[0].source.material); // the source chunk/race owns this material
  mesh.name = 'Stormline live lane guides batch';
  return {mesh,refresh() {
    let changed = false;
    for (const p of pieces) {
      if (p.visible === p.group.visible) continue;
      p.visible = p.group.visible;
      changed = true;
    }
    if (!changed) return;
    let at = 0;
    for (const p of pieces) {
      if (!p.visible) continue;
      for (const i of p.index.array) indices[at++] = p.first+i;
    }
    geometry.setDrawRange(0,at);
    if (at) {
      index.clearUpdateRanges();
      index.addUpdateRange(0,at);
      index.needsUpdate = true;
    }
  }};
}
