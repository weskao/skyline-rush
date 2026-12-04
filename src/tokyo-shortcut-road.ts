import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, type Material } from 'three';
import { profileRoad } from './track-profile-road.ts';
import { TOKYO_BRANCH_LANE, TOKYO_SHORTCUTS, tokyoShortcutFrame } from './tokyo-shortcuts.ts';

type Color = readonly [number, number, number];
const asphalt = [.04, .052, .071] as const;
const concrete = [.19, .22, .23] as const;
const amber = [.90, .48, .13] as const;
const steel = [.28, .30, .31] as const;
const gutter = [.075, .093, .095] as const;
const paving = [.135, .15, .15] as const;
const verge = [.067, .081, .076] as const;
type Frame = ReturnType<typeof tokyoShortcutFrame>;

export function tokyoShortcutMeshes() {
  const main = profileRoad('tokyo')!;
  return TOKYO_SHORTCUTS.map(branch => {
    const vertices: number[] = [], colors: number[] = [], base: number[] = [], trim: number[] = [];
    function ribbon(a: Frame, b: Frame, left: number, right: number, y: number, color: Color, endY = y) {
      const index = vertices.length / 3;
      const edges = [[left, y], [right, endY]] as const;
      for (const f of [a, b]) {
        for (const [offset, height] of left > right ? [edges[1], edges[0]] : edges) {
          vertices.push(f.point.x + f.right[0] * offset, f.point.y + height, f.point.z + f.right[2] * offset);
          colors.push(...color);
        }
      }
      (color === asphalt ? base : trim).push(index, index + 1, index + 2, index + 1, index + 3, index + 2);
    }
    function approach(at: number): Frame {
      const [x, z] = main.point(at, TOKYO_BRANCH_LANE), h = main.heading(at);
      return { point: { x, y: main.elevation!(at), z }, right: [Math.cos(h), 0, Math.sin(h)], forward: [0, 0, -1], up: [0, 1, 0] };
    }
    for (const [start, end] of [[branch.from - 68, branch.from], [branch.to + 5, branch.to + 57]] as const) {
      for (let at = start; at < end; at += 13) {
        for (const side of [-1, 1]) {
          const x = side * 2.55;
          ribbon(approach(at), approach(at + 6), x - .13, x + .13, .065, amber);
        }
      }
    }

    const at = (i: number) => tokyoShortcutFrame(branch, branch.from + (branch.to - branch.from) * i / 144);
    let previous = at(0);
    for (let i = 1; i <= 144; i++) {
      const next = at(i);
      const separated = main.offset!(next.point.x, next.point.z, 31) > 20;
      ribbon(previous, next, -4.32, 4.32, .055, asphalt);
      for (const side of [-1, 1]) {
        ribbon(previous, next, 4.32 * side, 4.47 * side, .07, amber);
        ribbon(previous, next, 4.47 * side, 5.18 * side, .071, concrete);
        if (!separated) continue;
        if (branch.id === 'A') {
          ribbon(previous, next, 5.18 * side, 5.52 * side, .073, gutter);
          ribbon(previous, next, 5.52 * side, 8.5 * side, .09, paving);
          ribbon(previous, next, 8.5 * side, 15 * side, .028, verge, -.12);
        } else {
          ribbon(previous, next, 5.18 * side, 5.18 * side, -.95, concrete, .45);
          ribbon(previous, next, 5.18 * side, 4.98 * side, .45, steel);
          if (i % 4 === 0) ribbon(previous, next, 4.98 * side, 4.83 * side, .451, amber);
        }
      }
      if (i % 4 < 2) ribbon(previous, next, -.085, .085, .064, concrete);
      previous = next;
    }
    return { id: branch.id, vertices, colors, indices: [...base, ...trim], baseCount: base.length };
  });
}

// Pavement reuses the main road's cached wet material. All details share the second draw.
export function createTokyoShortcutRoad(initialPavement: Material) {
  const group = new Group(), material = new MeshStandardMaterial({ vertexColors: true, roughness: .72, side: DoubleSide });
  for (const { id, vertices, colors, indices, baseCount } of tokyoShortcutMeshes()) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    const uv: number[] = [];
    for (let i = 0; i < vertices.length; i += 3) uv.push(vertices[i]! / 24, -vertices[i + 2]! / 24);
    geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geometry.addGroup(0, baseCount, 0);
    geometry.addGroup(baseCount, indices.length - baseCount, 1);
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new Mesh(geometry, [initialPavement, material]);
    mesh.name = 'Tokyo shortcut ' + id;
    group.add(mesh);
  }
  return {
    group,
    pave(pavement: Material) {
      for (const mesh of group.children) (mesh as Mesh<BufferGeometry, Material[]>).material[0] = pavement;
    },
    dispose() {
      for (const mesh of group.children) (mesh as Mesh).geometry.dispose();
      material.dispose();
    },
  };
}
