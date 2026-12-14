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
  // Three clears partial ranges after subdata, but not after initializing the full buffer.
  index.onUpload(() => index.clearUpdateRanges());
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(xyz,3));
  geometry.setAttribute('normal', new BufferAttribute(normals,3));
  geometry.setIndex(index);
  geometry.setDrawRange(0,0);
  const mesh = new Mesh(geometry,pieces[0].source.material); // the source chunk/race owns this material
  mesh.name = 'Stormline live lane guides batch';
  return {mesh,refresh() {
    let firstChanged = -1, prefix = 0;
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i]!;
      if (p.visible !== p.group.visible) {
        p.visible = p.group.visible;
        if (firstChanged < 0) firstChanged = i;
      } else if (firstChanged < 0 && p.visible) {
        prefix += p.index.count;
      }
    }
    if (firstChanged < 0) return;
    let at = prefix;
    for (let j = firstChanged; j < pieces.length; j++) {
      const p = pieces[j]!;
      if (!p.visible) continue;
      for (const i of p.index.array) indices[at++] = p.first + i;
    }
    geometry.setDrawRange(0,at);
    if (at > prefix) {
      // Retain previously queued writes until Three consumes/merges them.
      index.addUpdateRange(prefix,at-prefix);
      index.needsUpdate = true;
    }
  }};
}
