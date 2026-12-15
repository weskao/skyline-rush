import { classicRoadRoute, legacyClassicRoad } from './classic-road-routes.ts';
import { profileRoad } from './track-profile-road.ts';
import { raceTrack } from './race-tracks.ts';
import { CIRCUIT_ID, circuitFrame, writeCircuitLocalPosition } from './circuit-track.ts';
import { skyFrame, skyPoint, SKY_SPIRAL, type Vec3, type SkyPoint } from './sky-track.ts';
import { FROSTBITE_ID, frostbiteFrame, frostbiteObjectSpan } from './courses/frostbite-race.ts';
import { STORMLINE_ID, stormlineFrame } from './courses/stormline-megacity-race.ts';
import { VOLCANIC_ID, volcanicFrame } from './courses/volcanic-crown-race.ts';
import { MONSOON_ID, monsoonFrame } from './courses/monsoon-ruins-race.ts';
// Measured-route courses: point-to-point, no endless extension.
const MEASURED_FRAMES: Readonly<Record<string, typeof monsoonFrame>> = { [STORMLINE_ID]: stormlineFrame, [VOLCANIC_ID]: volcanicFrame, [MONSOON_ID]: monsoonFrame };

interface OverviewPoint { distance: number; x: number; y: number }

// The same distance-to-road mapping drives the race scene, previews and minimaps.
export { classicRoadCenter } from './classic-road-routes.ts';
const clamp = (value: number, from: number, to: number): number => Math.min(to, Math.max(from, value));
const unit = ([x, y, z]: Vec3): Vec3 => {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
};
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function trackPoint(trackId: string, distance: number, extended = false): SkyPoint {
  const track = raceTrack(trackId);
  if (!track) throw new Error(`Unknown track: ${trackId}`);
  if (trackId === CIRCUIT_ID) return circuitFrame(distance).point;
  if (trackId === FROSTBITE_ID) return frostbiteFrame(distance).point; // point-to-point: no endless extension
  if (Object.hasOwn(MEASURED_FRAMES, trackId)) return MEASURED_FRAMES[trackId](distance).point;
  const s = clamp(Number.isFinite(distance) ? distance : 0, 0, extended ? Number.MAX_SAFE_INTEGER : track.length);
  if (trackId === 'spiral') return skyPoint(s, extended);
  const road = classicRoadRoute(trackId) ?? profileRoad(trackId) ?? legacyClassicRoad;
  const [x, z] = road.point(s);
  return { x, y: road.elevation?.(s) ?? 0, z };
}

/** `span`: the car flies the Frostbite Rift span (`car.span`); other tracks ignore it. */
export function trackFrame(trackId: string, distance: number, extended = false, span = false) {
  const track = raceTrack(trackId);
  if (!track) throw new Error(`Unknown track: ${trackId}`);
  if (trackId === CIRCUIT_ID) return circuitFrame(distance);
  if (trackId === FROSTBITE_ID) return frostbiteFrame(distance, span);
  if (Object.hasOwn(MEASURED_FRAMES, trackId)) return MEASURED_FRAMES[trackId](distance);
  const s = clamp(Number.isFinite(distance) ? distance : 0, 0, extended ? Number.MAX_SAFE_INTEGER : track.length);
  if (trackId === 'spiral') return skyFrame(s, extended);
  const road = classicRoadRoute(trackId) ?? profileRoad(trackId);
  if (road) {
    const heading = road.heading(s), sin = Math.sin(heading), cos = Math.cos(heading);
    const pitch = road.pitch?.(s) ?? 0, rise = Math.sin(pitch), level = Math.cos(pitch);
    const [x, z] = road.point(s);
    return { point: { x, y: road.elevation?.(s) ?? 0, z }, forward: [sin * level, rise, -cos * level] as Vec3,
      right: [cos, 0, sin] as Vec3, up: [-sin * rise, level, cos * rise] as Vec3 };
  }
  const a = trackPoint(trackId, s - 0.5, extended);
  const b = trackPoint(trackId, s + 0.5, extended);
  // The end derivative is a one-sided difference, not a zero-length tangent.
  const forward = unit([b.x - a.x, b.y - a.y, b.z - a.z]);
  const right = unit([-forward[2], 0, forward[0]]);
  return { point: trackPoint(trackId, s, extended), forward, right, up: unit(cross(right, forward)) };
}

/** Frame used by a finished rival rolling on the visible road past the timing line. */
export function trackRunoutFrame(trackId: string, distance: number) {
  if (trackId !== FROSTBITE_ID && !Object.hasOwn(MEASURED_FRAMES, trackId)) return trackFrame(trackId, distance, true);
  const length = raceTrack(trackId)!.length, offset = distance - length;
  if (offset <= 0) return trackFrame(trackId, distance);
  const end = trackFrame(trackId, length), { point, forward } = end;
  return { ...end, point: { x: point.x + forward[0] * offset, y: point.y + forward[1] * offset, z: point.z + forward[2] * offset } };
}

/** Convert game-distance, lane and altitude to camera-relative 3D coordinates; per-particle callers pass a reused `out`. */
export function trackLocalPosition(trackId: string, distance: number, lateral = 0, altitude = 0, origin = 0, extended = false, out: Vec3 = [0, 0, 0]): Vec3 {
  if (trackId === CIRCUIT_ID) return writeCircuitLocalPosition(distance, lateral, altitude, origin, out);
  const span = trackId === FROSTBITE_ID && frostbiteObjectSpan(distance, lateral, altitude);
  const frame = span ? frostbiteFrame(distance, true) : trackFrame(trackId, distance, extended);
  const { point } = frame;
  const home = trackPoint(trackId, origin, extended);
  out[0] = point.x - home.x + frame.right[0] * lateral + frame.up[0] * altitude;
  out[1] = point.y - home.y + frame.right[1] * lateral + frame.up[1] * altitude;
  out[2] = point.z - home.z + frame.right[2] * lateral + frame.up[2] * altitude;
  return out;
}

// Fit the real lateral and longitudinal route extents to the small HUD map.
export const overviewFit = (points: readonly {x:number; y:number}[], mode: 'flat' | 'world-tour') => {
  const xs=points.map(p=>p.x), ys=points.map(p=>p.y);
  const minX=Math.min(...xs), maxX=Math.max(...xs), minY=Math.min(...ys), maxY=Math.max(...ys);
  const midX=(minX+maxX)/2, spanX=Math.max(maxX-minX,1), spanY=Math.max(maxY-minY,1);
  return (p: {x:number; y:number}) => ({
    x:.5 + (p.x-midX)/spanX*(mode==='flat'?.72:.84),
    y:.08 + (p.y-minY)/spanY*.84,
  });
};
export function trackOverviewProjection(trackId: string, count = 128) {
  const track=raceTrack(trackId);
  if(!track)throw new Error(`Unknown track: ${trackId}`);
  const size=Number.isInteger(count)?Math.max(2,Math.min(1000,count)):128;
  const points=Array.from({length:size},(_,i)=>{
    const distance=i*track.length/(size-1);
    const world=trackPoint(trackId,distance);
    return {distance,x:world.x,y:-world.z};
  });
  const base=overviewFit(points,classicRoadRoute(trackId)?'flat':'world-tour');
  if (trackId === 'spiral') {
    // Give the tower's real plan-view loop room on the map without redrawing the course.
    const center = -skyPoint(SKY_SPIRAL.start).z;
    const low = center - SKY_SPIRAL.radius, high = center + SKY_SPIRAL.radius;
    const start = Math.min(...points.map(point => point.y)), end = Math.max(...points.map(point => point.y));
    const project = (y: number) => y < low ? .08 + .21 * (y - start) / (low - start)
      : y > high ? .60 + .32 * (y - high) / (end - high) : .29 + .31 * (y - low) / (high - low);
    return {points,project:(point:{x:number;y:number})=>({...base(point),y:project(point.y)})};
  }
  // World Tour paths keep a world-geometry projection with nonuniform
  // schematic fit, so all ten courses are readable in the same small HUD.
  return {points,project:base};
}

export function trackOverview(trackId:string,count=128):OverviewPoint[]{
  const {points,project}=trackOverviewProjection(trackId,count);
  return points.map(p=>({distance:p.distance,...project(p)}));
}

const MAX_LOOK_TURN = 22 * Math.PI / 180;
/** `reach`, shortened where the road ahead (`forwardAt(metres)` from the car) turns more than 22° before it. */
export function limitLookReach(forwardAt: (metres: number) => readonly number[], reach: number): number {
  const f = forwardAt(0);
  const within = (metres: number): boolean => {
    const g = forwardAt(metres);
    return Math.acos(clamp(f[0] * g[0] + f[1] * g[1] + f[2] * g[2], -1, 1)) <= MAX_LOOK_TURN;
  };
  if (within(reach)) return reach;
  let low = 0, high = reach;
  for (let i = 0; i < 10; i++) {
    const mid = (low + high) / 2;
    if (within(mid)) low = mid;
    else high = mid;
  }
  return low;
}
/** Chase-camera look-ahead in metres: `reach`, shortened where the road turns more than 22° before it (hairpins). */
export function lookAheadDistance(trackId: string, distance: number, reach: number, extended = false): number {
  return limitLookReach(metres => trackFrame(trackId, distance + metres, extended).forward, reach);
}
