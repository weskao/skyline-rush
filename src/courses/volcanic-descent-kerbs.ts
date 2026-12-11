import * as THREE from 'three';
import { sampleVolcanicRoute, volcanicEdgeLength } from './volcanic-crown.ts';

const SPACING = 16, FIRST = 59, HALF = 7.4;
const ROCK = new THREE.Color('#1b1b20'), TOE = new THREE.Color('#363036');
const CAP = new THREE.Color('#66554a'), FRAME = new THREE.Color('#232129'), LIGHT = new THREE.Color('#f1a353');
export const hasVolcanicDescentKerbs = (edge: string) =>
  edge === 'ground-7' || edge === 'ground-8' || edge === 'ground-9';

/** A low bank outside each significant turn, with amber reflector paint.
 * The bank itself uses the existing shoulder draw, not a new material group. */
export function dressVolcanicDescentKerbs(shoulder: THREE.BufferGeometry, edge: string,
  from: number, to: number, side: number, half: number): THREE.BufferGeometry {
  const stations: number[] = [];
  const length = volcanicEdgeLength(edge), first = FIRST + Math.max(0, Math.ceil((from - FIRST) / SPACING)) * SPACING;
  for (let s = first; s < Math.min(to, length - 28); s += SPACING) {
    const previous = sampleVolcanicRoute(edge, s - 22), next = sampleVolcanicRoute(edge, s + 22);
    const centre = sampleVolcanicRoute(edge, s);
    const turn = (next.forward[0] - previous.forward[0]) * centre.right[0]
      + (next.forward[2] - previous.forward[2]) * centre.right[2];
    if (side * turn < -.075) stations.push(s);
  }
  if (!stations.length) return shoulder;

  const old = shoulder.getAttribute('position'), start = old.count;
  const positions = Array.from(old.array), faces = Array.from(shoulder.index!.array);
  const color = shoulder.getAttribute('color'), rgb: number[] = color ? Array.from(color.array) : [];
  if (!color) for (let i = 0; i < start; i++) rgb.push(ROCK.r, ROCK.g, ROCK.b);
  const quad = (a: number, b: number, c: number, d: number) => faces.push(a, b, c, a, c, d);
  for (const s of stations) {
    const centre = sampleVolcanicRoute(edge, s);
    const push = (f: typeof centre, offset: number, up: number, paint: THREE.Color) => {
      const i = positions.length / 3;
      positions.push(...f.point.map((p, k) => p + f.right[k] * side * (half + offset) + f.up[k] * up));
      rgb.push(paint.r, paint.g, paint.b);
      return i;
    };
    const before = sampleVolcanicRoute(edge, s - HALF), after = sampleVolcanicRoute(edge, s + HALF);
    const firstVertex = positions.length / 3;
    for (const frame of [before, centre, after]) {
      push(frame, 3.66, -1.8, TOE);
      push(frame, 4.00, .78, CAP);
      push(frame, 4.83, .78, CAP);
      push(frame, 5.38, -1.9, ROCK);
    }
    for (const a of [firstVertex, firstVertex + 4]) {
      quad(a,a+4,a+5,a+1);
      quad(a+1,a+5,a+6,a+2);
      quad(a+2,a+6,a+7,a+3);
    }
    quad(firstVertex,firstVertex+1,firstVertex+2,firstVertex+3);
    quad(firstVertex+8,firstVertex+9,firstVertex+10,firstVertex+11);
    const framedPatch = (from: number, to: number, bottom: number, top: number, color: THREE.Color, lift: number) => {
      const frameAt = (at: number) => {
        type Axis = typeof centre.point;
        const lerp = (a: Axis, b: Axis): Axis => [
          a[0]+(b[0]-a[0])*at/HALF, a[1]+(b[1]-a[1])*at/HALF, a[2]+(b[2]-a[2])*at/HALF,
        ];
        return { ...centre, point: lerp(centre.point, after.point),
          right: lerp(centre.right, after.right), up: lerp(centre.up, after.up) };
      };
      const a = frameAt(from), b = frameAt(to);
      const edgeOfFace = (height: number) => 3.66 + (height + 1.8) * (.34/2.58) - lift;
      quad(push(a,edgeOfFace(bottom),bottom,color),push(b,edgeOfFace(bottom),bottom,color),
        push(b,edgeOfFace(top),top,color),push(a,edgeOfFace(top),top,color));
    };
    framedPatch(1.2,2.44,.12,.59,FRAME,.036);
    framedPatch(1.36,2.27,.22,.48,LIGHT,.052);
  }
  shoulder.userData.descentKerbStart = start;
  shoulder.userData.descentKerbStations = stations;
  shoulder.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shoulder.setIndex(faces);
  shoulder.deleteAttribute('normal');
  shoulder.computeVertexNormals();
  shoulder.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  return shoulder;
}
