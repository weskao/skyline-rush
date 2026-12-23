import { MathUtils, type Vector3 } from 'three';
import { tokyoRailBridges, type TokyoRailBridge } from './tokyo-rail-bridge.ts';
import type { TrackSection } from './game-types.ts';
// In-race camera rig: one tunable table plus the pure math that reads it. src/world.js owns the Three.js camera
// and only applies these numbers; the ready-screen showcase views live in src/track-preview.ts.
import { MAX_SPEED } from './drive-rules.ts';
import { PICKUP_KICK_SHARE } from './pickup-feedback.ts';

/** One row per race view. Metres and degrees unless noted; angles the camera turns by are radians. */
export interface RaceCameraView {
  /** Distance behind the car origin (negative = ahead of it). */
  back: number;
  /** Eye height above the car origin. */
  height: number;
  /** Look-at point: height above the car and distance down the road. */
  look: number;
  ahead: number;
  /** Metres the look-at height drops at a full NITRO/BOOST share: shows the exhaust under the car, the eye does not move. */
  sprintLook: number;
  /** Classic flat roads: share of the car's lateral position the camera follows (1 = always straight behind). */
  follow: number;
  /** Vertical FOV at rest, and the degrees added per m/s. */
  fov: number;
  speedFov: number;
  /** Share of the dolly zoom: as the FOV widens the eye moves in so the car keeps its screen size (0 = fixed eye). */
  dolly: number;
  /** Extra eye height once fully airborne (reached at `flyAltitude` m). */
  flyLift: number;
  flyAltitude: number;
  /** Share of the car's drift yaw the camera orbits the other way, and how fast it gets there / comes back (1/s). */
  swing: number;
  swingIn: number;
  swingOut: number;
  /** Shake amplitude in radians at top speed, before the player's Camera shake setting. */
  speedShake: number;
  /** Road rumble: metres of eye translation at top speed per unit of the Camera shake setting, capped at RUMBLE_LIMIT. */
  rumble: number;
  /** NITRO/BOOST ignition kick: radians of pitch per unit of the Camera shake setting, capped at KICK_LIMIT. */
  kick: number;
  /** Hit / touchdown jolt: metres of eye translation at a full event per unit of the Camera shake setting, capped at JOLT_LIMIT. */
  jolt: number;
}

const SHARED = { speedFov: 0.115, flyAltitude: 6, swingIn: 4.5, swingOut: 3, kick: 0.085, jolt: 0.5 };
/** The kick is one damped swing: seconds it lasts, its frequency, and the most it may turn the camera (1.2 degrees). */
const KICK_TIME = 0.35, KICK_HZ = 4, KICK_LIMIT = 0.021;
/** The most a hit or a touchdown may move the eye (m). */
const JOLT_LIMIT = 0.2;
/** The dolly pivots on the rear bumper (m behind the origin) and stops widening at DOLLY_MAX_FOV degrees. */
const DOLLY_PIVOT = 2.4, DOLLY_MAX_FOV = 170;
/** Rumble: extra share at a full NITRO/BOOST, the most it may move the eye (m), its slow road waves and fine tyre buzz (Hz). */
const RUMBLE_SPRINT = 0.8, RUMBLE_LIMIT = 0.05, RUMBLE_HZ = [1.3, 2.1, 2.9, 1.7, 2.6] as const, RUMBLE_BUZZ_HZ = 17;
/** Longest frame (s) that still carries the buzz: 2.5 samples per cycle, or it folds back into a slow wobble. */
const RUMBLE_BUZZ_DT = 1 / (2.5 * RUMBLE_BUZZ_HZ);

export const RACE_CAMERA: Record<'chase' | 'chasePortrait' | 'first', RaceCameraView> = {
  chase: { ...SHARED, back: 7.6, height: 2.5, look: 1.5, ahead: 34, sprintLook: 3.5, follow: 0.74, fov: 57, dolly: 1, flyLift: 1.5, swing: 0.5, speedShake: 0, rumble: 0.12 },
  // Portrait's horizontal FOV is about half of landscape's: further back, wider, straight behind the car and a smaller swing
  // keep a sideways car in frame. It aims below the road so the car sits mid-frame, above the HUD readouts; the lower eye
  // keeps the rear bumper above them once the dolly has moved in.
  chasePortrait: { ...SHARED, back: 12, height: 2.5, look: -4, ahead: 34, sprintLook: 0, follow: 0.97, fov: 61, dolly: 1, flyLift: 1.5, swing: 0.25, speedShake: 0, rumble: 0.12 },
  // Seated eye height over the nose tip: ahead of the cabin shell and far enough forward that the sunlit bonnet (which
  // blooms into a white wash on phones) stays under the frame. It looks down the road, so no swing, dolly, lift or rumble.
  first: { ...SHARED, back: -2.3, height: 1, look: 0.95, ahead: 65, sprintLook: 0, follow: 1, fov: 60, dolly: 0, flyLift: 0, swing: 0, speedShake: 0.009, rumble: 0 },
};

const finite = (value: number, fallback = 0) => Number.isFinite(value) ? value : fallback;
const unit = (value: number) => Math.min(1, Math.max(0, finite(value)));

/** `mode` is world.cycleCamera()'s index: 0 chase, 1 first person. Returns the table row itself (no allocation). */
export const raceCameraView = (mode: number, portrait: boolean): RaceCameraView =>
  mode === 1 ? RACE_CAMERA.first : portrait ? RACE_CAMERA.chasePortrait : RACE_CAMERA.chase;

const halfTan = (fov: number) => Math.tan(fov * Math.PI / 360);
const dollyFov = (view: RaceCameraView, fov: number) => Math.min(DOLLY_MAX_FOV, Math.max(view.fov, finite(fov, view.fov)));
/**
 * Dolly zoom: distance behind the car for the chase FOV (speed + sprint + punch, no impact pinch). The eye moves in as
 * the FOV widens so the car keeps its standstill size while the background stretches; a narrower FOV never pulls back.
 */
export const rigBack = (view: RaceCameraView, fov: number): number =>
  view.back + view.dolly * (view.back - DOLLY_PIVOT) * (halfTan(view.fov) / halfTan(dollyFov(view, fov)) - 1);

/**
 * Look-at height for the dolly: re-aims the closer, wider camera so the horizon and the rear bumper keep their screen rows.
 * `sprint` (the eased NITRO/BOOST share, clamped to 0-1) lowers it by `sprintLook`, lifting the nozzles off the bottom edge.
 */
export function rigLook(view: RaceCameraView, fov: number, sprint = 0): number {
  const f = dollyFov(view, fov), spread = 1 + view.dolly * (halfTan(f) / halfTan(view.fov) - 1);
  return view.height - (view.height - view.look) * (rigBack(view, f) + view.ahead) / (view.back + view.ahead) * spread - view.sprintLook * unit(sprint);
}

export const rigHeight = (view: RaceCameraView, altitude: number): number => view.height + unit(altitude / view.flyAltitude) * view.flyLift;

/** Base FOV for the speed; the sprint kick and impact pinch are added by the caller. */
export const rigFov = (view: RaceCameraView, speed: number): number => view.fov + Math.max(0, finite(speed)) * view.speedFov;

/**
 * Keep the chase car inside a narrow viewport when the road immediately bends
 * away from the car's heading. Preserve the look target's height and distance.
 */
export function frameChaseSightline(eye: Vector3, look: Vector3, car: Vector3, aspect: number, verticalFov: number, frameShare = .5): void {
  const heading = Math.atan2(car.x - eye.x, car.z - eye.z);
  const dx = look.x - eye.x, dz = look.z - eye.z;
  const offset = Math.atan2(Math.sin(Math.atan2(dx, dz) - heading), Math.cos(Math.atan2(dx, dz) - heading));
  const limit = Math.atan(frameShare * aspect * Math.tan(verticalFov * Math.PI / 360));
  if (Math.abs(offset) <= limit) return;
  const angle = heading + Math.sign(offset) * limit, reach = Math.hypot(dx, dz);
  look.x = eye.x + Math.sin(angle) * reach;
  look.z = eye.z + Math.cos(angle) * reach;
}

/**
 * Bound vertical chase aim on a steep flight leg. A look-ahead point can be on
 * the far side of a crest while the car is still below it. Keep the original
 * horizontal aim and leave headroom for the complete car rather than its pivot.
 */
export function frameAirborneChasePitch(eye: Vector3, look: Vector3, car: Vector3, verticalFov: number): void {
  const dx = look.x - eye.x, dz = look.z - eye.z;
  const run = Math.hypot(dx, dz);
  if (run < .01) return;
  const carDepth = ((car.x - eye.x) * dx + (car.z - eye.z) * dz) / run;
  if (carDepth < .01) return;
  const pitch = Math.atan2(look.y - eye.y, run), carPitch = Math.atan2(car.y - eye.y, carDepth);
  const steepness = unit((Math.abs(pitch) - .18) / .20);
  const room = (.32 - .18 * steepness) * verticalFov * Math.PI / 180;
  const framed = Math.max(carPitch - room, Math.min(carPitch + room, pitch));
  if (framed !== pitch) look.y = eye.y + Math.tan(framed) * run;
}

/** Prevent low-pass interpolation across a sharp change of bearing from cutting through the rig's orbit. */
export function preserveGraphChaseRadius(eye: Vector3, car: Vector3, desiredEye: Vector3): void {
  const actual = eye.distanceToSquared(car), nominal = desiredEye.distanceToSquared(car);
  if (nominal - actual <= .01) return;
  if (actual < 1e-5) { eye.copy(desiredEye); return; }
  eye.sub(car).multiplyScalar(Math.sqrt(nominal / actual)).add(car);
}

/** Narrow legacy cameras need the same horizontal guard while an elevated shortcut rejoins the road. */
export function inPortraitShortcutLanding(sections: readonly TrackSection[], distance: number, altitude: number, aspect: number): boolean {
  return aspect < .8 && altitude > .6 && sections.some(s => s.type === 'shortcut' &&
    distance >= s.to - 45 && distance <= s.to + 64);
}

/** A shared safety bound for graph chase framing, irrespective of the active edge. It does not change camera mode, eye or FOV. */
export function frameGraphChaseVisibility(eye: Vector3, look: Vector3, car: Vector3, aspect: number, verticalFov: number): void {
  frameChaseSightline(eye, look, car, aspect, verticalFov, aspect < .8 ? .12 : .6);
  frameAirborneChasePitch(eye, look, car, verticalFov);
}

/**
 * Camera orbit around the car (radians, same sense as the car's yaw). It trails the drift yaw towards the opposite
 * side, so the flank turns into view, then eases back to centre more slowly once the car straightens.
 */
export function stepCameraSwing(swing: number, driftYaw: number, view: RaceCameraView, dt: number): number {
  if (!Number.isFinite(dt) || dt < 0 || !Number.isFinite(driftYaw)) return swing;
  const target = -driftYaw * view.swing;
  const rate = Math.abs(target) > Math.abs(swing) ? view.swingIn : view.swingOut;
  return target + (swing - target) * Math.exp(-rate * dt);
}

/**
 * Continuous speed tremble in radians; `strength` is the player's Camera shake setting (0–1). A NITRO/BOOST is not an
 * input: a shake held for the whole sprint reads as judder, so the sprint shows in the FOV, the dolly, rigKick and rigRumble.
 */
export function rigShake(view: RaceCameraView, speed: number, strength: number): number {
  const pace = unit(speed / MAX_SPEED);
  return unit(strength) * pace * pace * view.speedShake;
}

/**
 * Road rumble written to `out` (camera-local metres, z 0): slow 1-3 Hz road waves plus a fine tyre buzz, growing with the
 * square of the speed and with the eased sprint share. A translation, not a rotation: the car and the road move a few cm
 * while the horizon stays still, so it never reads as the old judder. `strength` is the Camera shake setting. `floor`
 * (rumbleFloor) lifts the top-speed amplitude to one rendered row; `dt` is the frame time, and the buzz is dropped when the
 * frame rate cannot carry it (0 = unknown, keeps it).
 */
export function rigRumble(view: RaceCameraView, speed: number, sprint: number, strength: number, time: number, out: Vector3, floor = 0, dt = 0): Vector3 {
  const pace = unit(speed / MAX_SPEED), on = unit(strength) > 0 && view.rumble > 0;
  const amp = on ? Math.min(RUMBLE_LIMIT, Math.max(unit(strength) * view.rumble, finite(floor)) * (1 + RUMBLE_SPRINT * unit(sprint))) * pace * pace : 0;
  if (!(amp > 0)) return out.set(0, 0, 0);
  const t = 2 * Math.PI * finite(time), [a, b, c, d, e] = RUMBLE_HZ, buzz = finite(dt) > RUMBLE_BUZZ_DT ? 0 : 0.1;
  const y = 0.9 * (Math.sin(a * t) + 0.6 * Math.sin(b * t + 1.7) + 0.4 * Math.sin(c * t + 4.1)) / 2 + buzz * Math.sin(RUMBLE_BUZZ_HZ * t);
  const x = (Math.sin(d * t + 0.6) + 0.5 * Math.sin(e * t + 2.3)) / 1.5;
  return out.set(0.45 * amp * x, 0.85 * amp * y, 0); // |(x, y)| <= amp
}

/** Metres of eye motion that move something `distance` m away by one row of a `rows`-tall frame at `fov` degrees. */
export function rumbleFloor(distance: number, fov: number, rows: number): number {
  const metres = 2 * distance * Math.tan(fov * Math.PI / 360) / rows;
  return distance > 0 && rows > 0 && Number.isFinite(metres) && metres > 0 ? metres : 0;
}

/**
 * Hit / touchdown jolt written to `out` (camera-local metres, z 0). `impact` and `landing` are world.js's 0–1 event
 * envelopes: a hit shakes both axes at ~8-10 Hz, a landing thumps y. Applied after lookAt like the rumble, because the
 * camera lerp (1 - e^(-7 dt)) keeps only ~11% of a 9.7 Hz shake. `strength` is the Camera shake setting.
 */
export function rigJolt(view: RaceCameraView, impact: number, landing: number, strength: number, time: number, out: Vector3): Vector3 {
  const amp = Math.min(JOLT_LIMIT, unit(strength) * view.jolt), hit = unit(impact), thump = unit(landing), t = finite(time);
  if (!(amp > 0) || hit + thump === 0) return out.set(0, 0, 0);
  const y = (0.6 * hit * Math.sin(t * 47) + 0.8 * thump * Math.sin(t * 41)) / Math.max(1, 0.6 * hit + 0.8 * thump);
  return out.set(amp * hit * Math.sin(t * 61), amp * y, 0);
}

const kickSwing = (age: number): number => age >= 0 && age < KICK_TIME ? Math.sin(2 * Math.PI * KICK_HZ * age) * (1 - age / KICK_TIME) ** 2 : 0;

/**
 * Pitch in radians `age` seconds after a NITRO/BOOST ignition: one damped swing from rest, 0 once it is over. A player
 * pickup taken at `pickup.time` adds the same swing at its tier's PICKUP_KICK_SHARE; the sum stays within KICK_LIMIT.
 */
export function rigKick(view: RaceCameraView, age: number, strength: number, pickup: { tier: string; time: number } | null = null, elapsed = 0): number {
  const swing = kickSwing(age) + (pickup ? (PICKUP_KICK_SHARE[pickup.tier] ?? 0) * kickSwing(elapsed - pickup.time) : 0);
  if (!swing) return 0;
  const pitch = Math.min(KICK_LIMIT, unit(strength) * view.kick) * swing;
  return Math.max(-KICK_LIMIT, Math.min(KICK_LIMIT, pitch));
}


let tokyoFlightRails: readonly TokyoRailBridge[] | undefined;
/** Ease around the actual lower rail spans, not the flight route or train mesh. */
export function tokyoFlightRailWeight(
  shortcut: TrackSection | undefined, distance: number, aspect: number, inFlight: boolean, altitude: number,
): number {
  if (!shortcut || !inFlight || !(altitude > .6) || !(aspect > 0) || !(distance >= shortcut.from && distance <= shortcut.to)) return 0;
  tokyoFlightRails ??= tokyoRailBridges().filter(row => row.solid && row.across && row.under < 9.3
    && row.at >= shortcut.from && row.at <= shortcut.to);
  let strength=0;
  for (const rail of tokyoFlightRails) {
    if (aspect >= .8 && rail.under >= 7.2) continue;
    const approach=MathUtils.smoothstep(distance,rail.from-20,rail.from-5);
    const release=1-MathUtils.smoothstep(distance,rail.to+8,rail.to+32);
    strength=Math.max(strength,approach*release);
  }
  return strength;
}

/** Bias the current chase rig, leaving the authored road and camera mode untouched. */
export function applyTokyoFlightSideEye(
  eye: Vector3, look: Vector3, car: Vector3, right: readonly number[], strength: number,
): void {
  if (!(strength>0)) return;
  const follow=1-.8*strength;
  eye.x=car.x+(eye.x-car.x)*follow+right[0]!*9*strength;
  eye.y-=2*strength;
  eye.z=car.z+(eye.z-car.z)*follow+right[2]!*9*strength;
  look.lerp(car,strength);
}


/** Preserve the two unframed stock camera rigs away from profiled routes. */
export function frameFlatRaceCamera(
  eye: Vector3, target: Vector3, x: number, altitude: number, lookCenter: number, center: number, view: RaceCameraView,
  back: number, height: number, look: number, swing: number, first: boolean,
): void {
  if (first) {
    eye.set(x*view.follow,altitude+height,back);
    target.set(x+lookCenter-center,altitude+look,-view.ahead);
  } else {
    eye.set(x*view.follow+Math.sin(swing)*back,altitude*.85+height,Math.cos(swing)*back);
    target.set(x*.7+(lookCenter-center)*.35,altitude*.85+look,-25);
  }
}

/**
 * Outside the flight corridor, the stock eye can sit above a rail soffit even
 * while the car is below it. Ease that eye under the girder without moving the car.
 */
function tuckEyeUnderRail(
  eye: Vector3, car: Vector3, forward: readonly number[], shortcut: TrackSection,
  distance: number, altitude: number, aspect: number,
): number {
  const lowerStrength=tokyoFlightRailWeight(shortcut,distance,aspect,true,altitude);
  const lower=lowerStrength>0?tokyoFlightRails?.find(row=>row.under<7.2&&distance>row.from-20&&distance<row.to+32):undefined;
  // The portrait eye trails farther back. Don't lift it until the eye, not
  // just the car, clears the upper girder's outgoing edge.
  const clearBehind=Math.max(0,(car.x-eye.x)*forward[0]!+(car.z-eye.z)*forward[2]!)+.4;
  const upper=!lower&&altitude>.6?tokyoFlightRails?.find(row=>row.under>=7.2&&distance>row.from-20&&distance<row.to+clearBehind+3):undefined;
  const rail=lower??upper;
  if (!rail || (upper&&eye.y<=upper.under-.3)) return 0;
  const strength=upper?MathUtils.smoothstep(distance,rail.from-20,rail.from-5)*(1-MathUtils.smoothstep(distance,rail.to+clearBehind,rail.to+clearBehind+3)):lowerStrength;
  const weight=strength*MathUtils.smoothstep(rail.under-altitude,.15,.45);
  if (!(weight>0)) return 0;
  eye.y=MathUtils.lerp(eye.y,Math.min(eye.y,rail.under-.3),weight);
  return weight;
}

let tokyoApproachRail: TokyoRailBridge | null | undefined;
export function orientTokyoRailChase(
  eye: Vector3, look: Vector3, car: Vector3, right: readonly number[],
  sections: readonly TrackSection[], distance: number, altitude: number, aspect: number,
  forward: readonly number[] = [0,0,-1], inShortcut = true, launching = false, lateral = 0,
): number {
  const shortcut=sections.find(s=>s.type==='shortcut'&&distance>=s.from-155&&distance<=s.to);
  if (!shortcut) return 0;
  if (!inShortcut) {
    if (!launching || !(aspect > 0)) return 0;
    if (distance>=shortcut.from) return tuckEyeUnderRail(eye,car,forward,shortcut,distance,altitude,aspect);
    if (tokyoApproachRail===undefined) tokyoApproachRail=tokyoRailBridges().find(row =>
      row.solid&&row.across&&row.side>0&&row.at>=shortcut.from-155&&row.at<shortcut.from&&row.under<8)??null;
    const rail=tokyoApproachRail;
    if (!rail || lateral<rail.near-2) return 0;
    // The authored approach support can occlude either chase lens before lift-off.
    const strength=MathUtils.smoothstep(distance,rail.from-26,rail.from-8)*(1-MathUtils.smoothstep(distance,rail.to+5,rail.to+21));
    if (!(strength>0)) return 0;
    eye.x=MathUtils.lerp(eye.x,car.x-right[0]!*8-forward[0]!*4,strength);
    eye.y=MathUtils.lerp(eye.y,car.y+1.7,strength);
    eye.z=MathUtils.lerp(eye.z,car.z-right[2]!*8-forward[2]!*4,strength);
    look.lerp(car,strength);
    return strength;
  }
  const strength=tokyoFlightRailWeight(shortcut,distance,aspect,true,altitude);
  if (!(strength>0)) return 0;
  const inlandRail=tokyoFlightRails?.find(rail=>distance>rail.from-20&&distance<rail.to+32&&(rail.under<7.2||aspect<.8));
  // The lower span's outboard abutment is solid from the ground to its deck: any eye on that side crosses it. Every
  // car that fits below the soffit takes the inland eye, held under it; a higher car keeps the side eye.
  const headroom=inlandRail?inlandRail.under-altitude:0,lower=!!inlandRail&&inlandRail.under<7.2;
  const inward=lower?MathUtils.smoothstep(headroom,.9,1.2):inlandRail?1:0,rise=lower?Math.min(1.7,headroom-.3):1.7;
  const x=eye.x,y=eye.y,z=eye.z;
  if(inward<1){
    applyTokyoFlightSideEye(eye,look,car,right,strength);
    for (const rail of tokyoFlightRails??[]) {
      if (rail.under>=7.2) continue;
      const below=MathUtils.smoothstep(distance,rail.at-9,rail.at-4)*(1-MathUtils.smoothstep(distance,rail.at+3,rail.at+9));
      eye.y-=.6*below;
    }
  } else look.lerp(car,strength);
  if(inward>0){
    const back=9/(Math.hypot(forward[0]!,forward[2]!)||1);
    eye.x=MathUtils.lerp(eye.x,MathUtils.lerp(x,car.x-right[0]!*3-forward[0]!*back,strength),inward);
    eye.y=MathUtils.lerp(eye.y,MathUtils.lerp(y,car.y+rise,strength),inward);
    eye.z=MathUtils.lerp(eye.z,MathUtils.lerp(z,car.z-right[2]!*3-forward[2]!*back,strength),inward);
  }
  return strength;
}

/** The eased sightline owns the rig at the rail, where ordinary camera lag would put the eye behind the deck again. */
export function tokyoFlightRailFollow(ordinary: number, sightline: number): number {
  return MathUtils.lerp(ordinary,1,sightline);
}

type BridgeRoof = { from: number; to: number; under?: number; branch?: string };
/**
 * A car flying under one of Tokyo's rail bridges keeps the chase eye under it too; the usual eye, 4 m over the car, is
 * level with the slab there. Down before the eye reaches the face, up again once it is out (it trails by up to 12 m).
 */
function holdEyeUnderBridge(eye: Vector3, road: number, roofs: readonly BridgeRoof[], distance: number, altitude: number, on?: string): void {
  for (const { from, to, under, branch } of roofs) {
    if (from > distance + 80) break;
    if (under === undefined || branch !== on || distance > to + 50) continue;
    const held = MathUtils.smoothstep(distance, from - 80, from - 35) * (1 - MathUtils.smoothstep(distance, to + 16, to + 50))
      * (1 - MathUtils.smoothstep(altitude, under, under + 1));
    const top = road + under + .85; // `under` is the highest wheels; the soffit is a car's height (1.2 m) over it
    if (eye.y > top) eye.y = MathUtils.lerp(eye.y, top, held);
  }
}

/** Tokyo's race chase: the flight corridor's rail poses, then the eye under any bridge the car flies under. */
export function orientTokyoChase(
  eye: Vector3, look: Vector3, car: Vector3, frame: { right: readonly number[]; forward: readonly number[] },
  race: { sections: readonly TrackSection[]; roofs?: readonly BridgeRoof[] }, distance: number, altitude: number, aspect: number,
  lateral: number, state: { inShortcut?: boolean; tokyoShortcut?: string }, launching: boolean,
): number {
  const strength = state.inShortcut || launching ? orientTokyoRailChase(eye, look, car, frame.right, race.sections, distance, altitude,
    aspect, frame.forward, !!state.inShortcut, launching, lateral) : 0;
  if (race.roofs && altitude > 0) holdEyeUnderBridge(eye, car.y - altitude, race.roofs, distance, altitude, state.tokyoShortcut);
  return strength;
}
