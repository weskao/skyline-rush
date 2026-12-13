import { MathUtils, Matrix4, Quaternion, Vector3, type PerspectiveCamera } from 'three';
import { sampleCinematic, type CinematicPose, type CinematicShot } from './cinematic-shots.ts';
import { applyCinematicImpact } from './cinematic-impact.ts';

export type CinematicEnd = 'complete' | 'skip' | 'cancel';
/** Active pane in fractions of the full canvas, not a replacement renderer viewport. */
export type CinematicPane = { x: number; y: number; width: number; height: number };
type ActiveSequence = { shots: readonly CinematicShot[]; started: number; done: (reason: CinematicEnd) => void };
const worldUp = new Vector3(0, 1, 0);

function entryMix(frame: ReturnType<typeof sampleCinematic>): number {
  if (!frame?.shot.easeFromLiveMs) return 1;
  const t = Math.min(1, frame.shotElapsed / frame.shot.easeFromLiveMs);
  return t * t * (3 - 2 * t);
}

/** Owns only a render camera. Not a race, input, audio or asset-loader clock. */
export function createCinematicDirector() {
  const eye = new Vector3(), toEye = new Vector3(), target = new Vector3();
  const along = new Vector3(), right = new Vector3();
  const matrix = new Matrix4(), qA = new Quaternion(), qB = new Quaternion();
  const baseEye = new Vector3(), baseQ = new Quaternion();
  let active: ActiveSequence | null = null;
  let frame: ReturnType<typeof sampleCinematic> = null;
  let baseFov = 0;
  let presentedElapsed: number | null = null;
  let liveShare = 0;

  function stop(reason: CinematicEnd) {
    const old = active;
    active = null;
    frame = null;
    presentedElapsed = null;
    old?.done(reason);
  }

  function local(out: Vector3, origin: Vector3, offset: CinematicPose['eye']) {
    return out.copy(origin).addScaledVector(right, offset[0]).addScaledVector(along, offset[2]).addScaledVector(worldUp, offset[1]);
  }

  function orient(pose: CinematicPose, origin: Vector3, outEye: Vector3, outQ: Quaternion, pullback: number, sideScale: number) {
    local(outEye, origin, pose.eye);
    local(target, origin, pose.target);
    if (pullback > 1) outEye.lerp(target, 1 - pullback);
    if (sideScale < 1) outEye.addScaledVector(right, pose.eye[0] * pullback * (sideScale - 1));
    // Keep camera off the road plane and avoid the degenerate lookAt case.
    outEye.y = Math.max(origin.y + .24, outEye.y);
    if (target.distanceToSquared(outEye) < 1e-6) target.add(along);
    outQ.setFromRotationMatrix(matrix.lookAt(outEye, target, worldUp));
  }

  function apply(now: number, camera: PerspectiveCamera, origin: Vector3, forward: Vector3, pane?: CinematicPane, laneX = 0): boolean {
    if (!active) return false;
    if (!Number.isFinite(now)) return false;
    frame = sampleCinematic(active.shots, now - active.started);
    if (!frame) { stop('complete'); return false; }
    if (frame.shot.liveOnly) return true;
    along.set(forward.x, 0, forward.z);
    if (along.lengthSq() < 1e-6) along.set(0, 0, -1);
    along.normalize();
    right.crossVectors(along, worldUp);
    const { shot, progress } = frame;
    if ((shot.outsideGridLane || shot.towardRoadCentre) && laneX > 0) right.negate();
    const usable = camera.aspect * (pane && shot.compactClearance ? Math.min(pane.width, pane.height) : 1);
    const compact = Math.max(0, .95 / usable - 1);
    const compactFit = Math.min(1.5, compact);
    const clearance = shot.compactClearance ?? 0;
    const pullback = Math.min(2.4, 1 + .68 * compact) * (1 + (clearance + ((shot.compactClearanceTo ?? clearance) - clearance) * progress) * compactFit);
    // Fit low road shots longitudinally so compact frames do not cross the near guardrail.
    const sideScale = shot.outsideGridLane || shot.keepRoadSide ? Math.min(1, (1 + .065 * compactFit) / pullback) : 1;
    const secondLeg = progress >= .5;
    const from = shot.via && secondLeg ? shot.via : shot.from;
    const to = shot.via && !secondLeg ? shot.via : shot.to;
    const segment = progress * 2 - (secondLeg ? 1 : 0);
    const blend = shot.via ? segment * segment * (3 - 2 * segment) : progress;
    orient(from, origin, eye, qA, pullback, sideScale);
    orient(to, origin, toEye, qB, pullback, sideScale);
    // Without an existing split projection there is no live pane framing to preserve.
    const canEaseEntry = !pane || !shot.compactClearance || camera.view?.enabled;
    const baseShare = liveShare = shot.live ? progress : canEaseEntry ? 1 - entryMix(frame) : 0;
    // The fit pane keeps the canvas lens, so its share of the width sets the field it shows across.
    const across = shot.minSpan ? 2 * MathUtils.RAD2DEG * Math.atan(Math.tan(shot.minSpan * MathUtils.DEG2RAD / 2) / (camera.aspect * (pane && shot.compactClearance ? pane.width : 1))) : 0;
    let lens = from.fov + (to.fov - from.fov) * blend;
    eye.lerp(toEye, blend);
    qA.slerp(qB, blend);
    if (shot.wideHero) {
      // A zero-slope envelope keeps the two original poses and moves into the close-up without a cut.
      const envelope = 4 * progress * (1 - progress);
      const close = envelope * envelope * MathUtils.smoothstep(usable, 1.25, 1.55);
      if (close > 0) {
        orient(shot.wideHero, origin, toEye, qB, pullback, sideScale);
        eye.lerp(toEye, close);
        qA.slerp(qB, close);
        lens = MathUtils.lerp(lens, shot.wideHero.fov, close);
      }
    }
    camera.position.lerp(eye, 1 - baseShare);
    camera.quaternion.slerp(qA, 1 - baseShare).normalize();
    camera.fov += (Math.max(across, lens) - camera.fov) * (1 - baseShare);
    camera.updateProjectionMatrix();
    return true;
  }

  return {
    get active() { return active !== null; },
    elapsedAt(now: number) { return active ? now - active.started : null; },
    get shot() { return frame?.shot.id ?? null; },
    get progress() { return frame?.progress ?? 0; },
    get presentedElapsed() { return presentedElapsed; },
    start(shots: readonly CinematicShot[], now: number, done: ActiveSequence['done']) {
      if (active) stop('cancel');
      if (!shots.length || !Number.isFinite(now)) { done('cancel'); return; }
      active = { shots, started: now, done };
    },
    apply,
    stop,
    /** Temporarily apply the shot, restoring the normal camera even if the renderer throws. */
    draw<T>(now: number, camera: PerspectiveCamera, origin: Vector3, forward: Vector3, submit: () => T, pane?: CinematicPane, laneX = 0, motion = false): T {
      if (!active) return submit();
      const sequence = active;
      baseEye.copy(camera.position);
      baseQ.copy(camera.quaternion);
      baseFov = camera.fov;
      if (!apply(now, camera, origin, forward, pane, laneX)) return submit();
      // A shot's authored hit rides on its pose; calm settings pass motion = false and see the pose alone.
      if (motion && frame && !frame.shot.liveOnly) applyCinematicImpact(camera, frame.shot.impact, frame.shotElapsed);
      const fitPane = frame?.shot.compactClearance ? pane : undefined;
      const liveView = fitPane && camera.view ? { ...camera.view } : null;
      const shifted = !frame?.shot.liveOnly && !fitPane && camera.aspect < .8 && camera.view?.enabled;
      if (fitPane) {
        const x = (.5 - fitPane.x - fitPane.width / 2) * camera.aspect, y = .5 - fitPane.y - fitPane.height / 2;
        // Blend the lens shift with the driving-camera entry, not on a separate cut.
        const mix = 1 - liveShare;
        if (mix > 0) {
          const fromX = liveView?.enabled ? liveView.offsetX / liveView.fullWidth * camera.aspect : 0;
          const fromY = liveView?.enabled ? liveView.offsetY / liveView.fullHeight : 0;
          const offsetX = fromX + (x - fromX) * mix, offsetY = fromY + (y - fromY) * mix;
          if (offsetX || offsetY) camera.setViewOffset(camera.aspect, 1, offsetX, offsetY, camera.aspect, 1);
          else if (camera.view?.enabled) camera.clearViewOffset(); // A centred, full-frame shot needs no view crop.
        }
      } else if (shifted) camera.clearViewOffset();
      try {
        const result = submit();
        if (active === sequence) presentedElapsed = now - sequence.started;
        return result;
      } finally {
        camera.position.copy(baseEye);
        camera.quaternion.copy(baseQ);
        camera.fov = baseFov;
        if (fitPane) camera.view = liveView;
        else if (shifted && camera.view) camera.view.enabled = true;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
      }
    },
  };
}
