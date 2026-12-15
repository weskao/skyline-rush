import { Matrix4, Quaternion, Vector3 } from 'three';
import type { RoadSampler } from './stormline-scenery.ts';

// Absolute edge metres keep the sequence fixed when the streamed chunk boundary moves.
const entryStations: Readonly<Record<string, readonly number[]>> = {
  'night-start': [84, 420, 772],
  's-boulevard': [168, 446, 718],
};

// Collector-only outlets on the remaining entry blocks between the signal pods.
const drainStations: Readonly<Record<string, readonly number[]>> = {
  'night-start': [252, 596, 950],
  's-boulevard': [582, 800],
};

/** Road UV x is 0 at the right kerb and 1 at the left. Pool only inside
 * the road next to each actual pod, including a tail across either seam. */
export function stormlineEntryWetLamps(edge:string,from:number,to:number) {
  return (entryStations[edge]??[]).flatMap((station,i)=>
    station+30>from&&station-30<to ? [[station,i%2?.82:.18] as const] : []);
}

type Part = { matrix: Matrix4; color: number };

function placer(edge: string, station: number, side: number, width: number, sample: RoadSampler, parts: Part[]) {
  const up = new Vector3(0, 1, 0), right = new Vector3(), back = new Vector3();
  const frame = sample(edge, station), yaw = new Quaternion();
  right.set(frame.right[0], 0, frame.right[2]).normalize();
  back.crossVectors(right, up);
  yaw.setFromRotationMatrix(new Matrix4().makeBasis(right, up, back));
  const origin = new Vector3(...frame.point).addScaledVector(right, side * (width / 2 + 3.4));
  return (x: number, y: number, z: number, w: number, h: number, d: number, color: number) => {
    const center = origin.clone().addScaledVector(right, side * x).addScaledVector(up, y).addScaledVector(back, -z);
    parts.push({ matrix: new Matrix4().compose(center, yaw, new Vector3(w, h, d)), color });
  };
}

/** Three dark slots read as a curbside iron collector, outside the lane and rail. */
function collector(box: ReturnType<typeof placer>) {
  box(-.63, .105, -2.25, 1.38, .21, 2.34, 0x596671);
  box(-.63, .23, -2.25, 1.15, .06, 1.98, 0x333f49);
  for (const offset of [-.58, 0, .58]) box(-.63, .264, -2.25 + offset, .91, .018, .21, 0x151c24);
}

/** Five-piece outlets on the blocks between signal pods; appended after the pods in the same batch. */
export function stormlineEntryDrains(edge: string, from: number, to: number, width: number, sample: RoadSampler) {
  const stations: number[] = [], parts: Part[] = [];
  for (const [i, station] of (drainStations[edge] ?? []).entries()) {
    if (station < from || station >= to) continue;
    stations.push(station);
    collector(placer(edge, station, i % 2 ? 1 : -1, width, sample, parts));
  }
  return { stations, parts };
}

export function stormlineEntryStreetside(edge: string, from: number, to: number, width: number, sample: RoadSampler) {
  const stations: number[] = [], parts: Part[] = [];
  for (const [i, station] of (entryStations[edge] ?? []).entries()) {
    if (station < from || station >= to) continue;
    stations.push(station);
    const box = placer(edge, station, i % 2 ? -1 : 1, width, sample, parts);
    // Opaque lens inset in a boxed housing, never an overlay or a new light source.
    box(.60, .14, 0, .90, .28, .85, 0x5a656e);
    box(.60, 2.13, 0, .28, 4, .29, 0x647784);
    box(.28, 4.06, 0, 1.15, .77, .60, 0x303d48);
    box(.28, 4.10, -.315, .74, .25, .056, 0xd6a360);
    collector(box);
  }
  return { stations, parts };
}
