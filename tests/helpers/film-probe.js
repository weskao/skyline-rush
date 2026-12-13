// Records what the renderer is handed at the moment each frame is submitted: the camera, its lens and
// view, and the film car. Vite dev server only (it rewrites one served module); production is untouched.
// The probe only depends on the three leading arguments; draw can gain optional trailing inputs.
const ANCHOR = /\bfunction\s+draw\s*\(\s*race\s*,\s*submit\s*,\s*frame(?:\s*,\s*[\w$]+)*\s*\)\s*\{/g;
const PROBE = `
    {
      const live = submit, frames = (globalThis.__filmFrames ??= []), seat = (globalThis.__filmSeat ??= {});
      if (frame?.actor) seat.car = frame.actor;
      submit = () => {
        seat.car?.updateWorldMatrix(true, false);
        frames.push({
          film: opening.active, shot: opening.shot, elapsed: opening.presentedElapsed, fov: camera.fov, aspect: camera.aspect,
          view: camera.view?.enabled ? [camera.view.offsetX / camera.view.fullWidth, camera.view.offsetY / camera.view.fullHeight] : [0, 0],
          projection: Array.from(camera.projectionMatrix.elements),
          eye: camera.position.toArray(), turn: camera.quaternion.toArray(),
          car: seat.car ? Array.from(seat.car.matrixWorld.elements) : null,
          canvas: [canvas.width, canvas.height],
        });
        if (frames.length > 900) frames.shift();
        return live();
      };
    }`;

export async function installDrawProbe(context, probe) {
  await context.route(/\/src\/world-cinematic-frames\.ts/, async route => {
    const response = await route.fetch(), body = await response.text();
    const matches = [...body.matchAll(ANCHOR)];
    if (matches.length !== 1) throw Error(`Expected exactly one frame capture hook in world-cinematic-frames.ts, found ${matches.length}`);
    await route.fulfill({ response, body: body.replace(ANCHOR, signature => signature + probe) });
  });
}

export const installFilmProbe = context => installDrawProbe(context, PROBE);

export function replaceFrameHook(source, anchor, replacement) {
  const matches = source.split(anchor).length - 1;
  if (matches !== 1) throw Error(`Expected exactly one capture hook for ${anchor}, found ${matches}`);
  return source.replace(anchor, () => replacement);
}

const spread = (a, b) => Math.max(...a.map((value, i) => Math.abs(value - b[i])));
/** Largest difference between two submitted frames, per part of the join contract. */
export function frameDifference(a, b) {
  const dot = Math.min(1, Math.abs(a.turn.reduce((sum, value, i) => sum + value * b.turn[i], 0)));
  return {
    eyeMetres: Math.hypot(...a.eye.map((value, i) => value - b.eye[i])),
    turnDegrees: 2 * Math.acos(dot) * 180 / Math.PI,
    fovDegrees: Math.abs(a.fov - b.fov),
    projection: spread(a.projection, b.projection),
    view: spread(a.view, b.view),
    viewport: spread(a.canvas, b.canvas),
    carPose: a.car && b.car ? spread(a.car, b.car) : NaN,
  };
}
