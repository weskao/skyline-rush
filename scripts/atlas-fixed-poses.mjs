import { trackPoint, trackRunoutFrame } from '../src/track-paths.ts';
import { classicRoadPosition } from '../src/classic-road-position.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { raceTrack } from '../src/race-tracks.ts';
import { moveFinishedCourseCar, placeCourseCar, stepCourseCar } from '../src/course-race.ts';
import { routeLength, sampleRoute } from '../src/course-route-frame.ts';

// Explicit metres keep visual A/B cameras reproducible across scene revisions.
export function parseAtlasFixedMetres(text, label='ATLAS_FIXED_M') {
  if (text === undefined) return [];
  const input = text.split(',').map(part=>part.trim());
  const metres = input.map(Number);
  if (input.length>24 || input.some(part=>!/^\d+(?:\.\d+)?$/.test(part)) ||
      metres.some(n=>!Number.isFinite(n)||n>20000) || new Set(metres).size!==metres.length) {
    throw Error(`${label} requires up to 24 distinct metre positions from 0 to 20000`);
  }
  return metres;
}

export function parseAtlasFixedClock(offset, absolute, fixed) {
  if (offset !== undefined && absolute !== undefined) throw Error('Clock offset and absolute time cannot be combined');
  const seconds = (value, key, max) => {
    if (value === undefined) return null;
    if (!/^\d+(?:\.\d+)?$/.test(value) || Number(value)>max)
      throw Error(`${key} requires seconds from 0 to ${max}`);
    return Number(value);
  };
  const timeOffset = seconds(offset,'ATLAS_FIXED_TIME_OFFSET_S',180) ?? 0;
  const absoluteTime = seconds(absolute,'ATLAS_FIXED_ABSOLUTE_TIME_S',600);
  if (offset !== undefined && !fixed) throw Error('An animation time offset requires fixed visual poses');
  if (absolute !== undefined && !fixed) throw Error('An absolute animation time requires fixed visual poses');
  return { timeOffset, absoluteTime };
}

// world.render adds race.elapsed to its idle clock. Absolute QA comparisons
// freeze that final clock even if the target pose has a different odometer.
export function atlasFixedIdleTime(elapsed, warmupSecond, timeOffset, absoluteTime) {
  return absoluteTime === null ? elapsed + timeOffset + warmupSecond : absoluteTime - elapsed;
}

export function parseAtlasOrbitAngle(text, fixed, camera) {
  if (text === undefined) return 0;
  if (!fixed || camera !== 'chase') throw Error('Orbit angle requires a fixed chase pose');
  if (!/^-?\d+(?:\.\d+)?$/.test(text) || Math.abs(Number(text))>180) {
    throw Error('ATLAS_FIXED_ORBIT_DEG requires an angle from -180 to 180');
  }
  return Number(text);
}

export function resolveAtlasDepthMethod(raw, fullReplay, fixedChase) {
  const method = raw ?? 'color';
  if (method !== 'color' && method !== 'direct') throw Error('Unknown atlas depth method');
  if (method === 'direct' && !fullReplay && !fixedChase) {
    throw Error('Direct depth requires a full replay or a fixed chase pose');
  }
  return method;
}

const classicAtlasRunout = ['canyon','aurora','coast'];
export function supportsAtlasFixedRunout(id) {
  return classicAtlasRunout.includes(id) || ['taipei','alpine','coastal','cosmic',
    'monsoon-ruins','volcanic-crown','stormline-megacity','frostbite-canyon','dune-tempest','skyfall-archipelago'].includes(id);
}

/** The Classic camera re-centres on the rolling vehicle. Anchor the check to
 * the finish gantry instead: comparing world-space vehicle origin alone can
 * accept a pose that never actually passed the timing line. */
export function atlasClassicRunoutExpectedOffset(id, metres, lane, altitude) {
  if (!classicAtlasRunout.includes(id)) return null;
  return classicRoadPosition(classicRoadRoute(id), metres, lane, altitude, raceTrack(id).length);
}

/** Finish the final real graph edge, then let the race's own runout
 * pose code move the car. Return the independent gantry-relative expectation. */
export function atlasGraphRunoutPose(race, metres, lane, altitude) {
  if (!race.course || !(metres > race.length)) return null;
  const runtime=race.course, graph=runtime.spec.graph, edge=graph.groundRoute.at(-1);
  const end=routeLength(graph,edge), f=sampleRoute(graph,edge,end), car=race.player;
  const offset=metres-race.length;
  Object.assign(car,{distance:race.length-1,x:lane,altitude:0,speed:25});
  placeCourseCar(runtime,'YOU',edge,end-1,car);
  car.distance=race.length+.001;
  if(stepCourseCar(runtime,'YOU',car,2,()=>null)!=='finished')
    throw Error('The graph car did not cross its real terminal edge');
  Object.assign(car,{distance:metres,altitude});
  moveFinishedCourseCar(runtime,'YOU',car);
  return f.forward.map((v,i)=>v*offset+f.right[i]*lane+f.up[i]*altitude);
}

/** Compare against the same race-relative frame used by the rendered car. */
export function atlasRunoutExpectedPosition(id, metres, lane, altitude) {
  // The timing line is in whole metres; measured road ends can be fractional.
  // The renderer rebases to the actual path point, not to that rounded line.
  const origin = trackPoint(id, metres);
  const {point,right,up} = trackRunoutFrame(id, metres);
  return ['x','y','z'].map((key,i)=>point[key]-origin[key]+right[i]*lane+up[i]*altitude);
}
