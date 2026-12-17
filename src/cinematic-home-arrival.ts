import { Quaternion, Vector3, type PerspectiveCamera, type Object3D } from 'three';
import { HOME_SHOWROOM_LAYER } from './home-showroom.js';

const up = new Vector3(0, 1, 0);
const unit = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);

export function homeArrivalCue(progress: number) {
  const t = unit(progress);
  const braking = smooth(unit((t - .39) / .43));
  const sideways = t > .30 && t < .82 ? Math.sin(Math.PI * smooth(unit((t - .30) / .52))) : 0;
  return {
    speed: 54 * (1 - braking), steer: sideways === 0 ? 0 : -.65 * sideways,
    nitro: t >= .08 && t < .54, drift: t >= .54 && t < .76,
    // Start offstage, but cross the frame edge before the venue fade fully clears.
    lateral: 1.8 * (1 - unit(t / .82)) ** 2.2,
    yaw: -.47 * (1 - braking) + .65 * sideways,
  };
}
export type HomeArrivalCue = ReturnType<typeof homeArrivalCue>;

const arrivalDrift = Object.freeze({ time: .8, dir: -1, grace: 0, nitro: 0 });
/** One projection of the arrival cue onto the shared vehicle effect and audio inputs. */
export function applyHomeArrivalDrive(car: {
  speed: number; steering?: number; boosting?: boolean; nitroTime?: number; drift?: { time: number } | null;
}, cue: HomeArrivalCue): void {
  car.speed = cue.speed;
  car.steering = cue.steer;
  car.boosting = cue.nitro;
  car.nitroTime = cue.nitro ? 1 : 0;
  car.drift = cue.drift ? arrivalDrift : null;
}


/** Express the approach in camera widths, then restore the true preview even on skip or a failed draw. */
export function createHomeArrival() {
  const base = new Vector3(), world = new Vector3(), target = new Vector3();
  const sideways = new Vector3(), angle = new Quaternion(), original = new Quaternion();
  const heading = new Vector3(), approach = new Vector3(), cross = new Vector3(), localUp = new Vector3(), worldRotation = new Quaternion();
  return function drawArrival<T>(car: Object3D, camera: PerspectiveCamera, progress: number, show: (cue: HomeArrivalCue) => T): T {
    const cue = homeArrivalCue(progress);
    if (cue.lateral === 0 && cue.yaw === 0) return show(cue);
    base.copy(car.position);
    original.copy(car.quaternion);
    car.getWorldPosition(world);
    camera.updateMatrixWorld();
    sideways.set(1, 0, 0).applyQuaternion(camera.quaternion).setY(0).normalize();
    car.getWorldQuaternion(worldRotation);
    heading.set(0, 0, -1).applyQuaternion(worldRotation).setY(0).normalize();
    // Enter from the side that lets the nose keep travelling forward in the live view.
    const direction = heading.dot(sideways) > .001 ? 1 : -1;
    approach.copy(sideways).multiplyScalar(direction);
    target.copy(world).project(camera);
    target.x -= direction * cue.lateral;
    target.unproject(camera).y = world.y;
    if (car.parent) car.parent.worldToLocal(target);
    const align = Math.atan2(cross.crossVectors(heading, approach).y, heading.dot(approach));
    localUp.copy(up);
    if (car.parent) localUp.applyQuaternion(car.parent.getWorldQuaternion(worldRotation).invert());
    car.position.copy(target);
    car.quaternion.premultiply(angle.setFromAxisAngle(localUp, align * (cue.speed / 54) - direction * cue.yaw * .42));
    car.updateMatrixWorld();
    try { return show(cue); } finally {
      car.position.copy(base);
      car.quaternion.copy(original);
      car.updateMatrixWorld();
    }
  };
}

type Race = ReturnType<typeof import('./game.js').createRace>;
type Skins = Partial<Record<import('./garage-skin-catalog.ts').SkinCategory, import('./garage-skin-catalog.ts').SkinId>>;
// Available in the locked production build as well as Garage; do not equip these on the account.
export const HOME_ARRIVAL_SKINS = { 'nitro-trail': 'nitro-trail-basic', 'drift-trail': 'drift-trail-basic' } as const;

export function createHomeArrivalEffects(apply: (ids: Skins) => void) {
  let equipped: Skins = {}, active = false, base: Race | undefined, preview: Race;
  return {
    setEquipped(ids: Skins) {
      equipped = ids;
      if (!active) apply(equipped);
    },
    begin(race: Race, cue: HomeArrivalCue) {
      if (!active) { active = true; apply(HOME_ARRIVAL_SKINS); }
      if (base !== race) { base = race; preview = { ...race, player: { ...race.player } }; }
      applyHomeArrivalDrive(preview.player, cue);
      return preview;
    },
    stop() {
      if (!active) return false;
      active = false; base = undefined;
      apply(equipped);
      return true;
    },
  };
}

/** Borrow the photo plate's isolated layer only while drawing the animated trailing particles. */
export function createHomeArrivalLayers(...roots: (Object3D | null | undefined)[]) {
  const drawables: Object3D[] = [];
  for (const root of roots) root?.traverse(node => drawables.push(node));
  const saved = new Int32Array(drawables.length);
  const restore = () => drawables.forEach((node, i) => { node.layers.mask = saved[i]!; });
  return () => {
    drawables.forEach((node, i) => { saved[i] = node.layers.mask; node.layers.enable(HOME_SHOWROOM_LAYER); });
    return restore;
  };
}
