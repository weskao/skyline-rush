// 3d-asset-pipeline item 35: a same-facing face within 5 cm (24-bit depth at ~290 m) of an overlapping one is a
// layer, not relief, and z-fights. Shared by every kit test that runs the check.
import { Vector3 } from 'three';

// Area two same-facing triangles share once projected onto their (near-)common plane: Sutherland-Hodgman clip.
export function sharedArea(a, b, normal) {
  const u = new Vector3().crossVectors(normal, Math.abs(normal.x) < .9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)).normalize();
  const v = new Vector3().crossVectors(normal, u);
  const flat = tri => tri.map(p => [p.dot(u), p.dot(v)]);
  let poly = flat(a);
  const clip = flat(b);
  for (let i = 0; i < 3 && poly.length; i++) {
    const [ax, ay] = clip[i], [bx, by] = clip[(i + 1) % 3];
    const side = ([x, y]) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    const next = [];
    for (let j = 0; j < poly.length; j++) {
      const p = poly[j], q = poly[(j + 1) % poly.length], sp = side(p), sq = side(q);
      if (sp >= 0) next.push(p);
      if (sp * sq < 0) { const t = sp / (sp - sq); next.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); }
    }
    poly = next;
  }
  let area = 0;
  for (let i = 0; i < poly.length; i++) { const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length]; area += x0 * y1 - x1 * y0; }
  return Math.abs(area) / 2;
}

/** Face pairs of the meshes (world space, after `updateMatrixWorld`) that are layered over one another. */
export function layeredFaces(meshes) {
  const tris = [];
  for (const mesh of meshes) {
    const position = mesh.geometry.attributes.position, index = mesh.geometry.index;
    for (let i = 0; i < index.count; i += 3) {
      const tri = [0, 1, 2].map(k => new Vector3().fromBufferAttribute(position, index.getX(i + k)).applyMatrix4(mesh.matrixWorld));
      const normal = new Vector3().crossVectors(tri[1].clone().sub(tri[0]), tri[2].clone().sub(tri[0]));
      if (normal.length() < 1e-8) continue;
      normal.normalize();
      tris.push({ tri, normal, offset: normal.dot(tri[0]) });
    }
  }
  const layered = [];
  for (let i = 0; i < tris.length; i++) {
    for (let j = i + 1; j < tris.length; j++) {
      const a = tris[i], b = tris[j];
      if (a.normal.dot(b.normal) < .999 || Math.abs(a.offset - b.offset) > .05) continue;
      if (sharedArea(a.tri, b.tri, a.normal) > 1e-4) layered.push(`${a.tri[0].toArray().map(n => n.toFixed(3))} / gap ${Math.abs(a.offset - b.offset).toFixed(4)} m`);
    }
  }
  return layered;
}
