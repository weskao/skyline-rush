// Render-only positions between fixed 60 Hz physics steps; simulation and collisions stay authoritative.
import { tokyoTrafficPreRoll } from './tokyo-traffic-vehicles.ts';
import { graphRenderTravel } from './course-render-pose.ts';

const FIELDS = ['distance', 'x', 'altitude', 'speed', 'steering', 'verticalSpeed'];

function capture(car, out = {}) {
  for (const field of FIELDS) out[field] = car[field] ?? 0;
  out.tokyoShortcut = car.tokyoShortcut;
  return out;
}

// Keep a route-aware snapshot for presentation only. Recovery and branch changes
// must never be inferred from a flattened odometer.
function captureCourse(race, id, out) {
  const car = race.course?.spec.graph.id === 'skyfall-archipelago' ? race.course.cars.get(id) : undefined;
  if (!car) { delete out.courseTravel; return; }
  const snap = out.courseTravel ??= {};
  snap.edgeId = car.travel.currentEdgeId; snap.localS = car.travel.localS;
  snap.lateral = car.travel.lateral; snap.altitude = car.travel.altitude;
  snap.runout = car.runout; snap.finished = car.travel.finished;
  snap.id = id; snap.race = race.course;
}

export function captureRaceMotion(race, previous = {}) {
  previous.player = capture(race.player, previous.player);
  previous.player.reseated = race.player.recovery?.reseated;
  captureCourse(race, 'YOU', previous.player);
  for (const kind of ['rivals', 'traffic']) {
    const snapshots = previous[kind] ??= [];
    const vehicles = race[kind];
    snapshots.length = vehicles.length;
    for (let i = 0; i < vehicles.length; i++) {
      snapshots[i] = capture(vehicles[i], snapshots[i]);
      captureCourse(race, vehicles[i].id, snapshots[i]);
    }
  }
  return previous;
}

export function interpolateMotion(car, previous, alpha, out = {}) {
  const t = Math.max(0, Math.min(1, alpha));
  for (const field of FIELDS) {
    const now = car[field] ?? 0;
    const before = previous?.[field] ?? now;
    out[field] = before + (now - before) * t;
  }
  return out;
}

// Drift's visual 25-degree yaw is presentation only; scoring and steering remain exact-step.
// `heading` is the nose's angle off the road (positive toward +x), drawn the same way as a drift's yaw.
export function smoothDriftYaw(yaw, drift, dt, heading = 0) {
  const target = (drift ? -drift.dir * Math.PI * 25 / 180 : 0) - heading;
  return yaw + (target - yaw) * (1 - Math.exp(-12 * Math.max(0, dt)));
}

// Reuse a buffer per visible car rather than allocating 50+ interpolated objects every frame.
export function poseFor(mesh, car, previous, alpha) {
  if (!previous || alpha >= 1 || previous.tokyoShortcut !== car.tokyoShortcut || (car.recovery?.reseated && !previous.reseated)) return car;
  return interpolateMotion(car, previous, alpha, mesh.userData.renderMotion ??= {});
}

export function renderTraffic(updateCar, meshes, race, distance, center, time, dt, previous, alpha, reducedMotion) {
  const preRoll = race.trackId === 'tokyo' && !race.endless && !reducedMotion && time < 0;
  for (let i = 0; i < meshes.length; i++) {
    const mesh = meshes[i], car = race.traffic[i];
    mesh.visible = !!car;
    if (!car) continue;
    const base = poseFor(mesh, car, previous?.[i], alpha);
    const pose = preRoll ? tokyoTrafficPreRoll(car, base, time, mesh.userData.trafficPreRoll ??= {}) : base;
    updateCar(mesh, car, distance, center, time, dt, false, undefined, pose, race.course ? graphRenderTravel(race.course, car.id, previous?.[i]?.courseTravel, alpha) : undefined);
  }
}

// NITRO/BOOST ignition squat (presentation only): the nose lifts SQUAT_PITCH radians (about 2 degrees) at a full squat share.
const SQUAT_PITCH = 0.034;
export const squatPitch = share => SQUAT_PITCH * Math.max(0, Math.min(1, Number.isFinite(share) ? share : 0));

// Lift that keeps the rear tyres on the road while the car pitches nose-up about its origin: the car squats on its rear axle.
export function rearAxleLift(mesh, pitch) {
  if (!pitch) return 0;
  let rear = 0;
  for (const wheel of mesh.userData.wheels ?? []) rear = Math.max(rear, wheel.position.z);
  return rear * mesh.scale.z * Math.sin(pitch);
}
