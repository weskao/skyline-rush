// Records, at the moment each opening frame is submitted, where the film's line trains and other cars are drawn and
// where they project. Vite dev server only (it rewrites one served module); production is untouched.
const ANCHOR = 'function draw(race, submit, frame, finishMs, preRaceMs) {';
const PROBE = `
    {
      const live = submit, beats = (globalThis.__worldBeats ??= []);
      submit = () => {
        if (opening.active && /^0[5-8]/.test(opening.shot ?? '')) {
          let root = player; while (root.parent) root = root.parent;
          const at = new Vector3(), shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
          const ndc = o => at.setFromMatrixPosition(o.matrixWorld).project(camera).toArray();
          const trains = [], cars = [];
          // The film poses the camera, and three refreshes its view matrix only inside render(): project through the pose drawn.
          root.updateMatrixWorld(); camera.updateMatrixWorld();
          root.traverse(o => {
            const line = o.userData.tokyoLine;
            if (line) trains.push({ index: line.index, at: line.at, live: shown(o), bridge: ndc(o.parent), far: camera.far, cars: shown(o) ? o.children.filter(c => c.visible).map(ndc) : [] });
            else if (o !== player && o.userData.roadDistance !== undefined && shown(o))
              cars.push({ distance: o.userData.roadDistance, ndc: ndc(o), gap: at.setFromMatrixPosition(o.matrixWorld).distanceTo(new Vector3().setFromMatrixPosition(player.matrixWorld)) });
          });
          const beat = { shot: opening.shot, elapsed: null, trains, cars, vp: camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse).elements.slice() };
          beats.push(beat);
          // The director stamps this frame's clock only after submit returns; until then it still holds the last frame's.
          queueMicrotask(() => { beat.elapsed = opening.presentedElapsed; });
          if (beats.length > 2000) beats.shift();
        }
        return live();
      };
    }`;

export async function installWorldBeatProbe(context) {
  await context.route(/\/src\/world-cinematic-frames\.ts/, async route => {
    const response = await route.fetch(), body = await response.text();
    if (!body.includes(ANCHOR)) throw Error('Missing capture hook in world-cinematic-frames.ts');
    await route.fulfill({ response, body: body.replace(ANCHOR, ANCHOR + PROBE) });
  });
}

export const inFrame = ([x, y, z]) => Math.abs(x) <= 1 && Math.abs(y) <= 1 && z < 1;
