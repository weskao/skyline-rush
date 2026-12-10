import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, Float32BufferAttribute, Vector2 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TOKYO_SIGN_FACES, tokyoSignCentre, tokyoSignPosts, type TokyoSignFace } from './tokyo-road-sign-plan.ts';

type Shape = typeof TOKYO_SIGN_FACES[TokyoSignFace][0];
type Point = readonly [number, number];
const faces = Object.keys(TOKYO_SIGN_FACES) as TokyoSignFace[];
const outline: Record<Shape, readonly Point[]> = {
  triangle: [[0, -.5], [.5, .5], [-.5, .5]],
  circle: Array.from({ length: 24 }, (_, n) => [Math.cos(n * Math.PI / 12) / 2, Math.sin(n * Math.PI / 12) / 2]),
  rectangle: [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]],
  pentagon: [[-.5, -.5], [.5, -.5], [.5, -.19], [0, .5], [-.5, -.19]],
  diamond: [[0, -.5], [.5, 0], [0, .5], [-.5, 0]],
};
const tile = 256, pad = 12, atlas = 1024;
const depth = .012;
const clampMetal = new Vector2((6.5) / atlas, 1 - (6.5) / atlas);
const plateMetal = new Vector2((17.5) / atlas, 1 - (6.5) / atlas);
const postMetal = new Vector2((28.5) / atlas, 1 - (6.5) / atlas);

function metalUv(geometry: BufferGeometry, uv: Vector2): BufferGeometry {
  const attr = geometry.getAttribute('uv') as BufferAttribute;
  for (let i = 0; i < attr.count; i++) attr.setXY(i, uv.x, uv.y);
  return geometry;
}

/** Folded sign sheet with a separate galvanized reverse. Front artwork and hardware share the same atlas. */
function sheet(face: TokyoSignFace): BufferGeometry {
  const [shape, width, height] = TOKYO_SIGN_FACES[face], y = tokyoSignCentre(face);
  const silhouette = outline[shape];
  const corners = shape === 'circle' ? silhouette : silhouette.flatMap(([x, yy], i) => {
    const previous = silhouette[(i + silhouette.length - 1) % silhouette.length]!, next = silhouette[(i + 1) % silhouette.length]!;
    return [previous, next].map(([nx, ny]) => [x + (nx - x) * .021, yy + (ny - yy) * .021] as const);
  });
  const index = faces.indexOf(face), column = index % 4, row = Math.floor(index / 4);
  const uvAt = ([x, yy]: Point) => [(column * tile + pad + (x + .5) * (tile - 2 * pad)) / atlas,
    1 - (row * tile + pad + (.5 - yy) * (tile - 2 * pad)) / atlas];
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  function vertex(point: Point, z: number, showFace: boolean, metal = plateMetal) {
    positions.push(point[0] * width, y + point[1] * height, z);
    uvs.push(...(showFace ? uvAt(point) : metal.toArray()));
  }
  for (const p of corners) vertex(p, depth, true);
  for (const p of corners) vertex(p, -depth, false);
  const size = corners.length;
  for (let i = 1; i < size - 1; i++) indices.push(0, i, i + 1, size, size + i + 1, size + i);
  for (const [i, p] of corners.entries()) {
    const q = corners[(i + 1) % size]!, edge = positions.length / 3;
    vertex(p, depth, false, clampMetal); vertex(p, -depth, false, clampMetal);
    vertex(q, -depth, false, clampMetal); vertex(q, depth, false, clampMetal);
    indices.push(edge, edge + 1, edge + 2, edge, edge + 2, edge + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function tokyoRoadSignModel(face: TokyoSignFace): BufferGeometry {
  const centre = tokyoSignCentre(face), mastHeight = centre + .15;
  const parts = [sheet(face)];
  const box = (x: number, y: number, z: number, width: number, height: number, length: number, color: Vector2) =>
    metalUv(new BoxGeometry(width, height, length).translate(x, y, z), color);
  for (const x of tokyoSignPosts(face)) {
    parts.push(metalUv(new CylinderGeometry(.051, .056, mastHeight, 8).translate(x, mastHeight / 2, -.157), postMetal));
    parts.push(box(x, .034, -.157, .213, .068, .213, clampMetal));
    for (const boltY of [centre - .14, centre + .14]) {
      parts.push(box(x, boltY, -.110, .17, .075, .16, clampMetal));
      parts.push(box(x, boltY, -.032, .28, .048, .042, plateMetal));
      for (const offset of [-.112, .112]) {
        const bolt = new CylinderGeometry(.016, .016, .013, 6).rotateX(Math.PI / 2);
        parts.push(metalUv(bolt.translate(x + offset, boltY, -.058), clampMetal));
      }
    }
  }
  const geometry = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return geometry;
}
