import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, Vector3, type Material } from 'three';
import type { ClassicRoad } from './classic-road-routes.ts';
import { profileRoad } from './track-profile-road.ts';
import { ROAD_UV_METRES } from './geometry.ts';
import { TOKYO_BRANCH_GUIDE, TOKYO_BRANCH_LANE, TOKYO_SHORTCUTS, TOKYO_SHORTCUT_EDGE_LINE, tokyoShortcutFrame, tokyoShortcutUvRun } from './tokyo-shortcuts.ts';
import { TOKYO_B_LAMPS, TOKYO_B_UV_LABEL } from './tokyo-b-pavement-pool.ts';

type Color = readonly [number, number, number];
const asphalt = [.04, .052, .071] as const;
const concrete = [.19, .22, .23] as const;
const amber = [.90, .48, .13] as const;
const whiteEdge = [.72, .74, .72] as const;
const steel = [.28, .30, .31] as const;
const gutter = [.075, .093, .095] as const;
const paving = [.135, .15, .15] as const;
const verge = [.067, .081, .076] as const;
const capstone = [.27, .285, .28] as const;
const bay = [.165, .19, .2] as const;
const soffit = [.115, .13, .135] as const;
const grate = [.03, .036, .04] as const;
const lamp = [1, .67, .32] as const;
/** Drawn lamps outshine the night light on the parapet: they read as lit and the bloom gives the concrete a warm halo. */
const LAMP_GLOW = [10, 6, 2.8] as const;
/** Lamp light on the parapet, added to its concrete: full behind the lamp, a share at the segment's ends, none past the next. */
const LAMP_SPILL = { color: [.75, .43, .12], ends: .32, cap: .4 } as const;
type Frame = ReturnType<typeof tokyoShortcutFrame>;
type Builder = ReturnType<typeof builder>;

/** Shortcut B stands on retained fill until its deck clears the street by this much, then on piers. */
export const TOKYO_VIADUCT = { piers: 2.8, slab: -1.25, crosshead: -2.05, pierEvery: 5 } as const;

function builder() {
  const vertices: number[] = [], colors: number[] = [], base: number[] = [], trim: number[] = [];
  function quad(color: Color, corners: readonly (readonly [Frame, number, number])[], lit = [0, 0]) {
    const index = vertices.length / 3;
    for (const [corner, [f, offset, height]] of corners.entries()) {
      vertices.push(f.point.x + f.right[0] * offset, f.point.y + height, f.point.z + f.right[2] * offset);
      const warmth = lit[corner >> 1]!;
      colors.push(...color.map((channel, k) => channel + LAMP_SPILL.color[k]! * warmth));
    }
    (color === asphalt ? base : trim).push(index, index + 1, index + 2, index + 1, index + 3, index + 2);
  }
  /** A strip between two frames; equal offsets with different heights make a wall. `lit` is the lamp light at each end. */
  function ribbon(a: Frame, b: Frame, left: number, right: number, y: number, color: Color, endY = y, lit?: number[]) {
    const [first, second] = left > right ? [[right, endY], [left, y]] as const : [[left, y], [right, endY]] as const;
    quad(color, [[a, ...first], [a, ...second], [b, ...first], [b, ...second]], lit);
  }
  /** A face across one frame, closing the ends of a pier. */
  function face(f: Frame, left: number, right: number, top: number, bottom: number, color: Color) {
    quad(color, [[f, left, top], [f, right, top], [f, left, bottom], [f, right, bottom]]);
  }
  return { vertices, colors, base, trim, quad, ribbon, face };
}

/** Street level under a branch point, relative to it, from the main road's nearest station (verge drop -0.12 m). */
export function groundBelow(main: ClassicRoad, f: Pick<Frame, 'point'>, near: { station: number }, behind = 24, ahead = 48) {
  let best = Infinity, station = near.station;
  for (let s = near.station - behind; s <= near.station + ahead; s += 2) {
    const [x, z] = main.point(s);
    const distance = Math.hypot(x - f.point.x, z - f.point.z);
    if (distance < best) {
      best = distance;
      station = s;
    }
  }
  near.station = station;
  return main.elevation!(station) - .12 - f.point.y;
}

function pier(mesh: Builder, a: Frame, b: Frame, ground: number) {
  const { slab, crosshead } = TOKYO_VIADUCT;
  for (const side of [-1, 1]) {
    mesh.ribbon(a, b, side * 1.1, side * 1.1, ground - .2, concrete, crosshead);
    mesh.ribbon(a, b, side * 4.6, side * 4.6, crosshead, concrete, slab);
  }
  mesh.ribbon(a, b, -4.6, 4.6, crosshead, bay);
  for (const f of [a, b]) {
    mesh.face(f, -1.1, 1.1, crosshead, ground - .2, bay);
    mesh.face(f, -4.6, 4.6, slab, crosshead, bay);
  }
}

/** The straight line between two frames, so a split wall stays exactly where the whole one was. */
function between(a: Frame, b: Frame, t: number): Frame {
  const mix = (from: number, to: number) => from + (to - from) * t;
  return {
    ...a,
    point: { x: mix(a.point.x, b.point.x), y: mix(a.point.y, b.point.y), z: mix(a.point.z, b.point.z) },
    right: [mix(a.right[0], b.right[0]), mix(a.right[1], b.right[1]), mix(a.right[2], b.right[2])],
  };
}

/** Inner face and cap of a parapet; the segment that carries a lamp is split behind it so the light peaks there. */
function parapet(mesh: Builder, a: Frame, b: Frame, i: number, side: number) {
  const { ends, cap } = LAMP_SPILL, slot = i % TOKYO_B_LAMPS.every;
  const lamp = between(a, b, 1 - TOKYO_B_LAMPS.back);
  const pieces: [Frame, Frame, number, number][] = slot === 0 ? [[a, lamp, ends, 1], [lamp, b, 1, ends]]
    : [[a, b, slot === 1 ? ends : 0, slot === TOKYO_B_LAMPS.every - 1 ? ends : 0]];
  for (const [from, to, start, end] of pieces) {
    mesh.ribbon(from, to, 5.18 * side, 5.18 * side, .071, concrete, 1, [start, end]);
    mesh.ribbon(from, to, 5.18 * side, 5.52 * side, 1, capstone, 1, [start * cap, end * cap]);
  }
}

/** Parapets with pipe rails, kerb grates, lamps and joints; retained fill where low, a slab on piers where high. */
function viaductSegment(mesh: Builder, at: (i: number) => Frame, i: number, ground: number) {
  const previous = at(i - 1), next = at(i);
  const elevated = ground < -TOKYO_VIADUCT.piers;
  for (const side of [-1, 1]) {
    parapet(mesh, previous, next, i, side);
    // The outer face is the retaining wall down to the street, or the slab fascia once piers carry the deck.
    mesh.ribbon(previous, next, 5.52 * side, 5.52 * side, elevated ? TOKYO_VIADUCT.slab : ground - .2, i % 2 ? bay : concrete, 1);
    mesh.ribbon(previous, next, 5.36 * side, 5.36 * side, 1.3, steel, 1.42);
    mesh.ribbon(previous, next, 5.36 * side, 5.36 * side, 1.12, steel, 1.17);
    if (i % 2 === 0) {
      mesh.ribbon(at(i - .03), next, 5.36 * side, 5.36 * side, 1, steel, 1.42);
      mesh.ribbon(at(i - .7), at(i - .55), 4.62 * side, 5 * side, .074, grate);
    }
    if (i % 3 === 0) {
      mesh.ribbon(at(i - .5), at(i - .44), 5.17 * side, 5.17 * side, .52, lamp, .66);
      mesh.ribbon(at(i - .53), at(i - .39), 5.16 * side, 5.16 * side, .26, gutter, .44);
      mesh.ribbon(at(i - .515), at(i - .41), 5.15 * side, 5.15 * side, .29, whiteEdge, .41);
    }
  }
  if (elevated) mesh.ribbon(previous, next, -5.52, 5.52, TOKYO_VIADUCT.slab, soffit);
  if (i % 12 === 6) {
    mesh.ribbon(at(i - .055), next, -4.32, 4.32, .062, gutter);
    mesh.ribbon(at(i - .06), at(i - .048), -4.32, 4.32, .065, steel);
    mesh.ribbon(at(i - .012), next, -4.32, 4.32, .065, steel);
  }
  if (elevated && i % TOKYO_VIADUCT.pierEvery === 0) pier(mesh, at(i - .12), at(i + .12), ground);
}

/** Blue advance diagram: main road ahead, B diverges left. Use the existing static trim draw. */
function bSplitSign(mesh: Builder, main: ClassicRoad, at: number, approach: Frame) {
  const [x, z] = main.point(at, -16);
  const back = { ...approach, point: { x, y: approach.point.y - .025, z } };
  const towardTraffic = (depth: number): Frame => ({ ...back, point: {
    ...back.point, x: x - approach.right[2] * depth, z: z + approach.right[0] * depth,
  } });
  const front = towardTraffic(.055), diagram = towardTraffic(.085);
  const blue = [.027, .16, .43] as const;
  for (const x of [-1.45, 1.45]) mesh.face(back, x - .09, x + .09, 4.2, 0, steel);
  mesh.face(back, -1.92, 1.92, 5.35, 3.05, steel);
  mesh.face(front, -1.92, 1.92, 5.35, 3.05, whiteEdge);
  mesh.face(diagram, -1.84, 1.84, 5.27, 3.13, blue);
  const ink = towardTraffic(.115);
  for (const [x, y, endX, endY] of [[.7, 3.38, .7, 4.72], [.7, 3.76, -.94, 4.62]] as const) {
    const run = Math.hypot(endX - x, endY - y);
    const dx = (endX - x) / run, dy = (endY - y) / run;
    const point = (x: number, y: number, across: number) => [ink, x - dy * across, y + dx * across] as const;
    mesh.quad(whiteEdge, [point(x, y, -.105), point(x, y, .105),
      point(endX, endY, -.105), point(endX, endY, .105)]);
    const tip = point(endX + dx * .43, endY + dy * .43, 0);
    mesh.quad(whiteEdge, [point(endX, endY, -.29), point(endX, endY, 0), tip, point(endX, endY, .29)]);
  }
}

export function tokyoShortcutMeshes() {
  const main = profileRoad('tokyo')!;
  return TOKYO_SHORTCUTS.map(branch => {
    const mesh = builder(), { ribbon } = mesh;
    function approach(at: number): Frame {
      const [x, z] = main.point(at, TOKYO_BRANCH_LANE), h = main.heading(at);
      return { point: { x, y: main.elevation!(at), z }, right: [Math.cos(h), 0, Math.sin(h)], forward: [0, 0, -1], up: [0, 1, 0] };
    }
    if (branch.id === 'B') {
      const signAt = branch.from - 92;
      bSplitSign(mesh, main, signAt, approach(signAt));
    }
    for (const [start, end] of [[branch.from - TOKYO_BRANCH_GUIDE.before, branch.from], [branch.to + 5, branch.to + TOKYO_BRANCH_GUIDE.after]] as const) {
      for (let at = start; at < end; at += 13) {
        for (const side of [-1, 1]) {
          const x = side * 2.55;
          ribbon(approach(at), approach(at + 6), x - .13, x + .13, .065, amber);
        }
      }
    }

    const station = (i: number) => branch.from + (branch.to - branch.from) * i / 144;
    const sample = (i: number) => tokyoShortcutFrame(branch, station(i));
    const frames = Array.from({ length: 145 }, (_, i) => sample(i));
    const at = (i: number) => frames[i] ?? sample(i);
    const open = frames.map(({ point }) => main.offset!(point.x, point.z, 31) > 20);
    const near = { station: branch.from };
    for (let i = 1; i <= 144; i++) {
      const previous = frames[i - 1]!, next = frames[i]!;
      const separated = open[i]!;
      ribbon(previous, next, -4.32, 4.32, .055, asphalt);
      for (const side of [-1, 1]) {
        ribbon(previous, next, 4.32 * side, 4.47 * side, .07, amber);
        ribbon(previous, next, 4.47 * side, 5.18 * side, .071, concrete);
        if (separated) ribbon(previous, next, (TOKYO_SHORTCUT_EDGE_LINE - .08) * side, (TOKYO_SHORTCUT_EDGE_LINE + .08) * side, .068, whiteEdge);
        // Hatched trim only on B's main-facing shoulder, between the amber edge and the rail.
        if (branch.id === 'B' && side > 0 && separated && i % 2 === 0 && (!open[i - 7] || !open[i + 7])) {
          mesh.quad(whiteEdge, [[at(i - .84), 4.52 * side, .085], [at(i - .51), 5.02 * side, .085],
            [at(i - .79), 4.52 * side, .085], [at(i - .46), 5.02 * side, .085]]);
        }
        if (!separated || branch.id !== 'A') continue;
        ribbon(previous, next, 5.18 * side, 5.52 * side, .073, gutter);
        ribbon(previous, next, 5.52 * side, 8.5 * side, .09, paving);
        ribbon(previous, next, 8.5 * side, 15 * side, .028, verge, -.12);
      }
      if (separated && branch.id === 'B') viaductSegment(mesh, at, i, groundBelow(main, next, near));
      if (i % 4 < 2) {
        ribbon(previous, next, -.085, .085, .064, concrete);
      }
    }
    const { vertices, colors, base, trim } = mesh;
    return { id: branch.id, vertices, colors, indices: [...base, ...trim], baseCount: base.length };
  });
}

/**
 * Asphalt continues the main ribbon's road UV (u across its 24 m width, v along the station), so grain, puddles and
 * normals run straight through both joins; with world UV they met the main road rotated and out of phase.
 */
function continueRoadUv(uv: number[], asphaltIndices: readonly number[], branch: typeof TOKYO_SHORTCUTS[number]) {
  const run = tokyoShortcutUvRun(branch), label = branch.id === 'B' ? TOKYO_B_UV_LABEL : 0;
  for (let i = 0; i < 144; i++) {
    // Corners per segment: near left, near right, far left, far right.
    for (let corner = 0; corner < 4; corner++) {
      const at = 2 * (asphaltIndices[i * 6]! + corner), side = corner % 2 ? 4.32 : -4.32;
      uv[at] = label + .5 + (TOKYO_BRANCH_LANE + side) / ROAD_UV_METRES;
      uv[at + 1] = (branch.from + run * (i + (corner >> 1)) / 144) / ROAD_UV_METRES;
    }
  }
}

// Pavement reuses the main road's cached wet material. All details share the second draw.
export function createTokyoShortcutRoad(initialPavement: Material) {
  const group = new Group(), material = new MeshStandardMaterial({ vertexColors: true, roughness: .72, side: DoubleSide });
  const position = new Vector3();
  const shortcuts = tokyoShortcutMeshes().map(({ id, vertices, colors, indices, baseCount }, branch) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
    for (let i = 0; i < colors.length; i += 3) {
      if (lamp.every((channel, k) => colors[i + k] === channel)) LAMP_GLOW.forEach((glow, k) => { colors[i + k]! *= glow; });
    }
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    const uv: number[] = [];
    for (let i = 0; i < vertices.length; i += 3) uv.push(vertices[i]! / ROAD_UV_METRES, -vertices[i + 2]! / ROAD_UV_METRES);
    continueRoadUv(uv, indices, TOKYO_SHORTCUTS[branch]!);
    geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geometry.addGroup(0, baseCount, 0);
    geometry.addGroup(baseCount, indices.length - baseCount, 1);
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    const mesh = new Mesh(geometry, [initialPavement, material]);
    mesh.name = 'Tokyo shortcut ' + id;
    mesh.renderOrder = 2; // covers the main road's decals beneath it
    group.add(mesh);
    return { geometry, detailReach: id === 'A' ? 1_000 : 2_500 };
  });
  return {
    group,
    update(visible: boolean, offset: Vector3, point: { x: number; y: number; z: number }, trimDistant: boolean) {
      group.visible = visible;
      if (!visible) return;
      group.position.copy(offset);
      position.copy(point);
      for (const { geometry, detailReach } of shortcuts) {
        // Street-level trim disappears into city haze sooner than the open viaduct.
        const distant = trimDistant && geometry.boundingBox!.distanceToPoint(position) > detailReach;
        geometry.setDrawRange(0, distant ? geometry.groups[0]!.count : Infinity);
      }
    },
    pave(pavement: Material) {
      for (const mesh of group.children) (mesh as Mesh<BufferGeometry, Material[]>).material[0] = pavement;
    },
    dispose() {
      for (const mesh of group.children) (mesh as Mesh).geometry.dispose();
      material.dispose();
    },
  };
}
