import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { frostbiteFrame } from './frostbite-race.ts';

// A continuous cut in the outside snow bank, not individual freestanding rocks.
// The front and the back return below the old terrain; the middle is stepped.
const PROFILE = [
  [48, -8, -.15, '#497f9b'], [51, 8, -1, '#397eaa'], [53, 19, -.82, '#75b5d5'],
  [56, 20, 0, '#dceef6'], [68, 22, 0, '#cee5ef'], [73, 34, -1, '#548fb3'],
  [78, 36, 0, '#e3f1f6'], [89, -9, 0, '#d0e5ef'],
] as const;
const COLORS = PROFILE.map(row => new Color(row[3]));
const snow = new Color('#e5f5fa'), blue = new Color('#28678e');

export function buildFrostbiteHairpinWall(ground: (x: number, z: number, y: number) => number) {
  const positions: number[] = [], colors: number[] = [], uv: number[] = [], faces: number[] = [];
  const stations = [5105, 5119, 5135, 5149, 5163, 5176, 5189, 5200];
  const taper = [0, .67, .94, .86, 1, .91, .68, 0];
  const lower = [0, 3, -2.8, 2.3, -3.6, 2.1, -1.5, 0];
  const upper = [0, -2, 4.1, -3.9, 3.2, -2.5, 2.4, 0];
  const stride = PROFILE.length;
  for (const [i, s] of stations.entries()) {
    const { point, right, forward } = frostbiteFrame(s);
    for (const [j, [offset, rise, mask]] of PROFILE.entries()) {
      const relief = j > 0 && j < 7 ? (j < 4 ? lower[i]! : upper[i]!) : 0;
      const bend = Math.sin(i * 1.7 + j * .9) * 2.1 + relief * .62;
      const x = point.x - right[0] * (offset + bend) + forward[0] * bend;
      const z = point.z - right[2] * (offset + bend) + forward[2] * bend;
      const shape = taper[i]!;
      const base = ground(x, z, point.y);
      const y = base + (rise < 0 ? rise : -8 + (rise + 8 + relief) * shape);
      positions.push(x, y, z);
      const color = COLORS[j]!.clone().lerp(snow, (1 - shape) * .65);
      if (mask < 0) color.lerp(blue, shape * (.18 + .12 * Math.sin(i * 2.12 + j)));
      color.toArray(colors, colors.length);
      uv.push(0, mask * shape);
      if (i && j) {
        const a = (i - 1) * stride + j - 1, b = a + stride;
        faces.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const wall = new BufferGeometry();
  wall.setAttribute('position', new Float32BufferAttribute(positions, 3));
  wall.setAttribute('color', new Float32BufferAttribute(colors, 3));
  wall.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  wall.setIndex(faces);
  wall.computeVertexNormals();
  return wall;
}

export function bakeFrostbiteBankDetail(terrain: BufferGeometry, wall: BufferGeometry, key: "iceBand" | "hairpinWall" | "waterfallSlate" | "basinHorizon") {
  const baked = mergeGeometries([terrain, wall])!;
  baked.userData = { ...terrain.userData, [key + "Index"]: terrain.index!.count,
    [key + "Vertex"]: terrain.attributes.position!.count };
  terrain.dispose();
  wall.dispose();
  return baked;
}
