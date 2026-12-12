import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { createCinematicDirector } from '../src/cinematic-director.ts';
import { PRE_RACE, POST_RACE, finishShotsForViewport, preRaceCutShade, sampleCinematic } from '../src/cinematic-shots.ts';

// The live rigs of src/race-camera.ts and the fold projection of src/foldable-viewport.ts.
const LAYOUTS = [
  { name: 'wide', w: 1600, h: 900 },
  { name: 'landscape phone', w: 844, h: 390 },
  { name: 'portrait', w: 390, h: 844 },
  { name: 'tablet', w: 820, h: 1180 },
  { name: 'book fold', w: 900, h: 700, pane: { x: 462 / 900, y: 0, width: 438 / 900, height: 1 }, shift: [-.18, 0] },
  { name: 'tabletop fold', w: 620, h: 840, pane: { x: 0, y: 0, width: 1, height: 408 / 840 }, shift: [0, .20] },
];
const origin = new Vector3(), forward = new Vector3(0, 0, -1);
const hull = [-1.1, 1.1].flatMap(x => [0, 1.4].flatMap(y => [-2.58, 2.47].map(z => new Vector3(x, y, z))));

function liveCamera({ w, h, shift }) {
  const aspect = w / h, portrait = aspect < .8;
  const camera = new PerspectiveCamera(portrait ? 61 : 57, aspect, .1, 2000);
  camera.position.set(0, 2.5, portrait ? 12 : 7.6);
  camera.lookAt(0, portrait ? -4 : 1.5, -34);
  if (shift) camera.setViewOffset(aspect, 1, shift[0] * aspect, shift[1], aspect, 1);
  camera.updateProjectionMatrix();
  return camera;
}
const snapshot = camera => ({ eye: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov,
  view: camera.view?.enabled ? [camera.view.offsetX, camera.view.offsetY] : [0, 0] });
/** Draws one film frame and returns what the lens actually was inside the submit. */
function frameAt(director, camera, ms, layout, laneX = 0, motion = false) {
  return director.draw(ms, camera, origin, forward, () => {
    camera.updateMatrixWorld();
    const lens = camera.clone(); // the director restores the live camera after the submit
    return { ...snapshot(camera), screen: point => {
      const p = point.clone().project(lens);
      return [(1 + p.x) / 2, (1 - p.y) / 2];
    } };
  }, layout.pane, laneX, motion);
}
const inPane = ([x, y], pane = { x: 0, y: 0, width: 1, height: 1 }, margin = .01) =>
  x > pane.x + margin && x < pane.x + pane.width - margin && y > pane.y + margin && y < pane.y + pane.height - margin;
const sameLens = (a, b, metres = .02) => a.eye.distanceTo(b.eye) < metres && a.q.angleTo(b.q) < .004 &&
  Math.abs(a.fov - b.fov) < .05 && Math.abs(a.view[0] - b.view[0]) < .002 && Math.abs(a.view[1] - b.view[1]) < .002;
const start = shots => { const director = createCinematicDirector(); director.start(shots, 0, () => {}); return director; };

test('the grid film is one move after its single aerial-to-trackside dip', () => {
  const at = id => PRE_RACE.slice(0, PRE_RACE.findIndex(shot => shot.id === id)).reduce((ms, shot) => ms + shot.ms, 0);
  assert.equal(PRE_RACE.filter(shot => shot.dipOnEntry).map(shot => shot.id).join(), '17-starting-grid');
  assert.equal(preRaceCutShade(at('18-race-countdown')), 0, 'no light dip covers the detail move');
  for (const layout of LAYOUTS) for (const laneX of [-2.5, 2.5]) {
    const camera = liveCamera(layout), director = start(PRE_RACE);
    let previous = frameAt(director, camera, at('17-starting-grid'), layout, laneX);
    for (let ms = at('17-starting-grid') + 10; ms < 3000; ms += 10) {
      const now = frameAt(director, camera, ms, layout, laneX);
      // 10 ms of film: a continuous dolly, never a cut.
      assert.ok(now.eye.distanceTo(previous.eye) < .9, `${layout.name}: camera jumped ${now.eye.distanceTo(previous.eye)} m at ${ms} ms`);
      assert.ok(now.q.angleTo(previous.q) < .12, `${layout.name}: camera swung ${now.q.angleTo(previous.q)} rad at ${ms} ms`);
      assert.ok(Math.abs(now.view[0] - previous.view[0]) < .02 && Math.abs(now.view[1] - previous.view[1]) < .02, `${layout.name}: projection jumped at ${ms} ms`);
      previous = now;
    }
  }
});

test('the detail beat is a close shot of the tail on the outside of the grid lane, inside the active pane', () => {
  const detail = PRE_RACE.find(shot => shot.id === '18-race-countdown'), ends = 1050 + 800 + detail.ms;
  assert.equal(sampleCinematic(PRE_RACE, ends - 1).shot.id, '18-race-countdown');
  const rearWheel = side => new Vector3(side * .95, .36, 1.4), exhaust = new Vector3(0, .42, 2.5);
  for (const layout of LAYOUTS) for (const laneX of [-2.5, 2.5]) {
    const frame = frameAt(start(PRE_RACE), liveCamera(layout), ends - 1, layout, laneX), side = Math.sign(laneX);
    assert.equal(Math.sign(frame.eye.x), side, `${layout.name}: stay outside the lane, clear of the same-row rival`);
    assert.ok(frame.eye.z > 2.6, `${layout.name}: look at the tail from behind the rear bumper`);
    assert.ok(frame.eye.y < 1.1, `${layout.name}: wheel-height lens`);
    for (const point of [rearWheel(side), exhaust]) assert.ok(inPane(frame.screen(point), layout.pane, .04), `${layout.name}: detail left the pane`);
    // The subject is the outside rear corner: the whole tyre and the near end of the tail, never cut by a narrow pane or a fold.
    const corner = [[1.1, .36, 1.05], [1.1, .72, 1.4], [1.1, 0, 1.4], [1.1, .5, 2.58]].map(([x, y, z]) => new Vector3(side * x, y, z));
    // A wide frame has room for the far end of the tail as well.
    if (layout.w > layout.h && !layout.pane) corner.push(new Vector3(-side * 1.1, .5, 2.58));
    for (const point of corner) assert.ok(inPane(frame.screen(point), layout.pane, .02), `${layout.name}: the rear corner is cropped (${frame.screen(point)})`);
    const [left, right] = [frame.screen(new Vector3(-1.1, .5, 2.58))[0], frame.screen(new Vector3(1.1, .5, 2.58))[0]];
    const paneWidth = layout.pane?.width ?? 1;
    assert.ok(Math.abs(right - left) > .3 * paneWidth, `${layout.name}: the tail fills the pane (${Math.abs(right - left) / paneWidth})`);
  }
  // Long, medium and close: the aerial is far above, the pass frames the whole car, the detail is within a few metres.
  const wide = LAYOUTS[0], distance = ms => frameAt(start(PRE_RACE), liveCamera(wide), ms, wide, 2.5).eye.length();
  assert.ok(distance(0) > 20 && distance(1450) > 7 && distance(1450) < 11 && distance(ends - 1) < 5.6);
});

test('the grid lens never enters a car of the real field, from any grid slot', () => {
  for (const layout of LAYOUTS) for (const laneX of [-2.5, 2.5]) for (const row of [0, 1, 2, 3]) {
    const camera = liveCamera(layout), director = start(PRE_RACE);
    // Every other slot of the 2 × 4 grid, relative to the player: rows 12 m apart, lanes at ±2.5 m.
    const cars = [-2.5, 2.5].flatMap(x => [0, 1, 2, 3].map(r => [x - laneX, (r - row) * 12])).filter(([x, ahead]) => x || ahead);
    for (let ms = 1050; ms < 3000; ms += 10) {
      const { eye } = frameAt(director, camera, ms, layout, laneX);
      assert.ok(Math.abs(eye.x) > 1.5 || Math.abs(eye.z) > 3 || eye.y > 1.9, `${layout.name}: lens inside the player car at ${ms} ms`);
      for (const [x, ahead] of cars) {
        assert.ok(Math.abs(eye.x - x) > 1.4 || Math.abs(eye.z + ahead) > 2.9 || eye.y > 1.9,
          `${layout.name}: lens inside the car at ${x},${ahead} from row ${row}, ${ms} ms`);
      }
    }
  }
});

test('the handoff leaves the detail for the exact live rig and projection, in every layout', () => {
  assert.deepEqual(PRE_RACE.map(shot => shot.id), ['16-race-preparation', '17-starting-grid', '18-race-countdown', '19-gameplay-handoff']);
  assert.equal(PRE_RACE.reduce((ms, shot) => ms + shot.ms, 0), 3000);
  for (const layout of LAYOUTS) {
    const camera = liveCamera(layout), live = snapshot(camera), director = start(PRE_RACE);
    const last = frameAt(director, camera, 2999.9, layout, 2.5);
    assert.ok(sameLens(last, live), `${layout.name}: the last film frame is not the live camera`);
    assert.ok(sameLens(snapshot(camera), live, 1e-9), `${layout.name}: the live camera was not restored`);
    assert.equal(director.apply(3000, camera, origin, forward), false, 'the film releases at 3 s');
  }
});

const tables = layout => [false, true].map(winner => finishShotsForViewport(layout.w / layout.h, Boolean(layout.pane), winner));

test('every finish variant leaves the live camera without a cut and stays one move to the hero', () => {
  for (const layout of LAYOUTS) for (const shots of tables(layout)) for (const laneX of [-6, 6]) {
    assert.deepEqual(shots.map(({ id, ms }) => [id, ms]), POST_RACE.map(({ id, ms }) => [id, ms]));
    const camera = liveCamera(layout), live = snapshot(camera), director = start(shots);
    let previous = frameAt(director, camera, 0, layout, laneX);
    assert.ok(sameLens(previous, live, 1e-6), `${layout.name}: the finish film starts off the live camera`);
    for (let ms = 10; ms < 3500; ms += 10) {
      const now = frameAt(director, camera, ms, layout, laneX);
      assert.ok(now.eye.distanceTo(previous.eye) < .9, `${layout.name}: camera jumped ${now.eye.distanceTo(previous.eye)} m at ${ms} ms`);
      assert.ok(now.q.angleTo(previous.q) < .12, `${layout.name}: camera swung at ${ms} ms`);
      assert.ok(Math.abs(now.view[0] - previous.view[0]) < .02 && Math.abs(now.view[1] - previous.view[1]) < .02, `${layout.name}: projection jumped at ${ms} ms`);
      for (const point of hull) assert.ok(inPane(now.screen(point), layout.pane), `${layout.name}: car left the pane at ${ms} ms`);
      previous = now;
    }
    assert.ok(sameLens(snapshot(camera), live, 1e-9), `${layout.name}: the live camera was not restored`);
  }
});

test('the finish passes low behind the tail on the road side of the car, then lifts to the flank', () => {
  for (const layout of LAYOUTS) for (const shots of tables(layout)) for (const laneX of [-6, 6]) {
    const camera = liveCamera(layout), director = start(shots);
    const low = frameAt(director, camera, 675, layout, laneX), flank = frameAt(director, camera, 1349, layout, laneX);
    assert.equal(Math.sign(low.eye.x), -Math.sign(laneX), `${layout.name}: shoot from the road, not from beyond the rail`);
    assert.ok(low.eye.y < flank.eye.y && low.eye.y < 1.2 * (layout.w < layout.h || layout.pane ? 2.6 : 1), `${layout.name}: low pass at ${low.eye.y} m`);
    assert.ok(low.eye.z > 2.6, `${layout.name}: behind the tail, where the trail and exhaust are`);
    // A wide frame travels up to a side-on flank; a narrow frame or fold pane cranes up the same rear quarter instead.
    if (layout.w > layout.h && !layout.pane) assert.ok(Math.abs(flank.eye.z) < 3.4, `${layout.name}: side-on flank at ${flank.eye.z}`);
    else assert.ok(flank.eye.y > low.eye.y + 1.5, `${layout.name}: crane from ${low.eye.y} to ${flank.eye.y} m`);
  }
});

test('first place ends on a higher, wider hero; other places stay level and closer; nothing else differs', () => {
  for (const layout of LAYOUTS) {
    const [level, podium] = tables(layout);
    assert.notEqual(level, podium);
    assert.equal(finishShotsForViewport(layout.w / layout.h, Boolean(layout.pane)), level, 'no result means the level settle');
    assert.deepEqual(level[0], podium[0], 'both places share the crossing');
    assert.deepEqual(level[1].from, podium[1].from);
    const end = shots => frameAt(start(shots), liveCamera(layout), 3499, layout, 0);
    const a = end(level), b = end(podium);
    assert.ok(b.eye.y > a.eye.y + .6, `${layout.name}: the winning hero rises`);
    assert.ok(b.eye.length() > a.eye.length() + .8 && b.fov >= a.fov, `${layout.name}: the winning hero settles wider`);
  }
});

test('the world picks the finish variant from the recorded place and latches the road side, read only', async () => {
  const { Object3D } = await import('three');
  const { createWorldCinematicFrames } = await import('../src/world-cinematic-frames.ts');
  const eyeAt = (position, x, x2 = x) => {
    const camera = liveCamera(LAYOUTS[0]), player = new Object3D();
    const draw = createWorldCinematicFrames({ canvas: {}, camera, player, allowRaceMotion: () => true });
    const race = Object.freeze({ phase: 'finished', trackId: 'coast', result: Object.freeze({ position, time: 61.2 }), player: Object.freeze({ x }) });
    draw(race, () => {}, undefined, 700);
    return draw(Object.freeze({ ...race, player: Object.freeze({ x: x2 }) }), () => camera.position.clone(), undefined, 3499);
  };
  assert.ok(eyeAt(1, 4).y > eyeAt(2, 4).y + .6, 'only the winner gets the rise');
  assert.ok(eyeAt(2, 4).equals(eyeAt(8, 4)));
  assert.ok(eyeAt(2, 4).x < 0 && eyeAt(2, -4).x > 0, 'the camera works from the road side of the car');
  assert.ok(eyeAt(2, 4, -.2).equals(eyeAt(2, 4)), 'a coasting car that drifts over the centre line does not flip the film');
});

test('a new race starts clean after a held finish: no backdrop, grade or light from the previous run', async () => {
  const { createPresentation } = await import('../src/presentation.ts');
  const { configureRaceFilmBloom } = await import('../src/upcoming-lighting.ts');
  const lights = [], finishSkip = [], preludeSkip = [];
  const presentation = createPresentation(undefined, { finishCamera: () => true, racePrelude: () => true,
    showPreludeLight: shade => lights.push(shade), showFinishSkip: v => finishSkip.push(v), showPreludeSkip: v => preludeSkip.push(v) });
  const { createRace } = await import('../src/game.js');
  const { finishRace } = await import('../src/race-finish.js');
  const done = createRace('coast');
  done.phase = 'racing';
  done.elapsed = 60;
  done.player.speed = 60;
  done.player.distance = done.length;
  finishRace(done, done.length - 1, 1 / 60);
  presentation.update(done, 0, false, 0);
  assert.equal(presentation.update(done, .02, false, 4).finishBackdropMs, 3499);
  for (const restart of ['race again', 'restart from pause', 'track switch']) {
    const next = { phase: 'countdown', countdown: 3, mode: 'classic', player: { speed: 0, distance: 0 } };
    assert.equal(presentation.beforeCountdown(next, .016, false, true), true, `${restart}: the warm-up frame holds the countdown`);
    const state = presentation.update(next, .016, false, .016);
    assert.equal(state.finishBackdropMs, null, `${restart}: the held finish camera is released`);
    assert.equal(state.finishCameraMs, null);
    assert.equal(state.results, false);
    const pass = { enabled: true, strength: 0, threshold: 0 };
    assert.equal(configureRaceFilmBloom(pass, 'medium', .5, 1.2, false, state, false), null, `${restart}: no finish grade on the grid`);
    assert.equal(presentation.beforeCountdown(next, .016, false, false), true);
    assert.equal(state.preRaceCameraMs, 0, `${restart}: the grid film plays from its first frame`);
    presentation.afterDraw();
    assert.equal(lights.at(-1), 0, `${restart}: no light dip is carried over`);
    assert.equal(finishSkip.at(-1), false);
    assert.equal(preludeSkip.at(-1), true);
    // Leave this run mid-film, as Restart from pause does.
    presentation.beforeCountdown(next, .35, false, false);
    presentation.beforeCountdown(next, .35, false, false);
    presentation.beforeCountdown(next, .35, false, false);
    presentation.afterDraw();
    assert.ok(lights.at(-1) > 0, 'this run reached its own dip');
  }
});

test('the finish opens on the live frame: the Skip control arrives without a light or veil over the scene', async () => {
  const { bindFinishCinematicUI } = await import('../src/finish-cinematic-ui.ts');
  const added = [], handlers = {};
  const button = { hidden: true, before: node => added.push(node), addEventListener: (type, fn) => { handlers[type] = fn; } };
  const previous = globalThis.document;
  globalThis.document = { createElement: tag => ({ tag, setAttribute() {} }) };
  try {
    let skipped = 0;
    const ui = bindFinishCinematicUI(button, () => true, () => skipped++);
    ui.showFinishSkip(true);
    assert.equal(button.hidden, false);
    assert.deepEqual(added, [], 'every layout eases out of the live camera, so nothing covers the first frames');
    handlers.click();
    assert.equal(skipped, 1);
    ui.showFinishSkip(false);
    assert.equal(button.hidden, true);
  } finally { globalThis.document = previous; }
});

test('the first grid frame on screen is already the film: the warm-up frame is shot 16, and the film takes the screen as that frame is submitted', async () => {
  const { createPresentation } = await import('../src/presentation.ts');
  const shown = [];
  const presentation = createPresentation(undefined, { racePrelude: () => true, showPreludeSkip: visible => shown.push(visible) });
  const race = { phase: 'countdown', countdown: 3, mode: 'classic', player: { speed: 0, distance: 0 } };
  assert.equal(presentation.beforeCountdown(race, .016, false, true), true, 'the warm-up frame still holds the countdown');
  const state = presentation.update(race, .016, false, .016);
  assert.equal(state.preRaceCameraMs, 0, 'the frame that warms the grid is drawn from the opening aerial');
  assert.equal(state.preRaceFilm, false, 'the loader keeps the screen while scenery is pending');
  assert.equal(shown.at(-1), false);
  for (let i = 0; i < 200; i++) presentation.beforeCountdown(race, .05, false, true);
  assert.equal(state.preRaceCameraMs, 0, 'a long load never runs or expires the film clock');
  assert.equal(state.preRaceFilm, false);
  presentation.afterDraw();
  assert.equal(state.preRaceFilm, true, 'the frame that reached the screen is the film: HUD and loader step aside in the same task');
  assert.equal(shown.at(-1), true);
  presentation.beforeCountdown(race, .016, false, false);
  assert.equal(state.preRaceCameraMs, 0);
  presentation.beforeCountdown(race, .1, false, false);
  assert.equal(state.preRaceCameraMs, 100);
  assert.equal(race.countdown, 3);
});

test('with the film off or Comfort on, the warm-up frame stays on the driver\'s rig and nothing takes the screen', async () => {
  const { createPresentation } = await import('../src/presentation.ts');
  for (const [film, calm] of [[false, false], [true, true]]) {
    const shown = [];
    const presentation = createPresentation(undefined, { racePrelude: () => film, showPreludeSkip: visible => shown.push(visible) });
    const race = { phase: 'countdown', countdown: 3, mode: 'classic', player: { speed: 0, distance: 0 } };
    assert.equal(presentation.beforeCountdown(race, .016, calm, true), true);
    const state = presentation.update(race, .016, calm, .016);
    presentation.afterDraw();
    assert.equal(state.preRaceCameraMs, null);
    assert.equal(state.preRaceFilm, false);
    assert.equal(presentation.beforeCountdown(race, .016, calm, false), false, 'the countdown starts at once');
    assert.ok(shown.every(visible => !visible));
  }
});

test('the opening aerial keeps the player\'s car inside the active pane, folds included', () => {
  for (const layout of LAYOUTS) for (const laneX of [-2.5, 2.5]) for (const ms of [0, 350, 700, 1049]) {
    const frame = frameAt(start(PRE_RACE), liveCamera(layout), ms, layout, laneX);
    assert.equal(sampleCinematic(PRE_RACE, ms).shot.id, '16-race-preparation');
    for (const point of hull) assert.ok(inPane(frame.screen(point), layout.pane), `${layout.name}: car left the pane at ${ms} ms (${frame.screen(point)})`);
    assert.ok(frame.eye.y > 5, `${layout.name}: the establishing shot stays an aerial`);
  }
});

test('race hits ride on the films as data: felt at each beat, gone at the handoff and the hold, car still in frame', () => {
  const beats = shots => shots.flatMap(shot => (shot.impact ?? []).map(hit => `${shot.id}+${hit.at}`)).join();
  assert.equal(beats(PRE_RACE), '17-starting-grid+40,19-gameplay-handoff+0');
  assert.equal(beats(finishShotsForViewport(16 / 9, false)), '20-finish-line+0,20-finish-line+675');
  assert.equal(beats(finishShotsForViewport(16 / 9, false, true)), '20-finish-line+0,20-finish-line+675,21-post-race+1600');
  assert.equal(beats(finishShotsForViewport(.46, false, true)), beats(finishShotsForViewport(16 / 9, false, true)), 'compact frames get the same beats');
  const films = [[PRE_RACE, 1050, 3000, [1130, 2560]], [finishShotsForViewport(16 / 9, false, true), 0, 3500, [60, 740, 3000]],
    [finishShotsForViewport(.46, true, true), 0, 3500, [60, 740, 3000]]];
  for (const layout of LAYOUTS) for (const [shots, from, end, hits] of films) {
    const calm = start(shots), moved = start(shots), camera = liveCamera(layout);
    const a = ms => frameAt(calm, camera, ms, layout, 2.5), b = ms => frameAt(moved, camera, ms, layout, 2.5, true);
    for (const ms of hits) assert.ok(!sameLens(a(ms), b(ms), .004), `${layout.name}: a hit is felt at ${ms} ms`);
    // The film's first frame and its last one (the live rig, or the hero held behind Results) carry no hit.
    for (const ms of [0, end - 1]) assert.ok(sameLens(a(ms), b(ms), 1e-6), `${layout.name}: no hit at ${ms} ms`);
    const centre = origin.clone().setY(.7);
    for (let ms = from; ms < end; ms += 20) {
      if (inPane(a(ms).screen(centre), layout.pane)) assert.ok(inPane(b(ms).screen(centre), layout.pane), `${layout.name}: a hit pushes the car out of the pane at ${ms} ms`);
    }
  }
});
