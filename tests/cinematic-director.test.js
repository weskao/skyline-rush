import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { createCinematicDirector } from '../src/cinematic-director.ts';
import { OPENING, PRE_RACE, sampleCinematic } from '../src/cinematic-shots.ts';

// Opening samples are named by shot and share of that shot, so retiming the table moves them with it.
const openingAt = (id, share = 0) => {
  const index = OPENING.findIndex(shot => shot.id === id);
  assert.ok(index >= 0, id);
  return OPENING.slice(0, index).reduce((ms, shot) => ms + shot.ms, 0) + OPENING[index].ms * share;
};

test('the opening owns exactly 18 seconds with all thirteen shots in order', () => {
  assert.equal(OPENING.length, 13);
  assert.equal(OPENING.reduce((s, shot) => s + shot.ms, 0), 18_000);
  let t = 0;
  for (const [index, shot] of OPENING.entries()) {
    assert.equal(sampleCinematic(OPENING, t).index, index);
    assert.equal(sampleCinematic(OPENING, t + shot.ms - 0.1).index, index);
    t += shot.ms;
  }
  assert.equal(sampleCinematic(OPENING, t), null);
});

test('camera interpolation holds its endpoints, remains normalized and never changes projection aspect', () => {
  const camera = new PerspectiveCamera(57, 390 / 844, .1, 600);
  const director = createCinematicDirector();
  const car = new Vector3(0, 0, 0), forward = new Vector3(0, 0, -1);
  director.start(OPENING, 0, () => {});
  assert.equal(director.apply(0, camera, car, forward), true);
  const first = camera.position.clone();
  director.apply(700, camera, car, forward);
  assert.ok(first.distanceTo(camera.position) > .02);
  assert.ok(Math.abs(camera.quaternion.length() - 1) < 1e-10);
  assert.equal(camera.aspect, 390 / 844);
  assert.ok(camera.fov >= 15 && camera.fov <= 85);
});

test('finish, skip and replacement release a sequence once, and never apply stale samples', () => {
  const events = [];
  const director = createCinematicDirector();
  const camera = new PerspectiveCamera();
  const car = new Vector3(), forward = new Vector3(0, 0, -1);
  director.start(OPENING, 1200, reason => events.push(['first', reason]));
  director.start(OPENING, 1300, reason => events.push(['second', reason]));
  assert.equal(director.apply(1400, camera, car, forward), true);
  director.stop('skip');
  const oldPose = camera.position.clone();
  assert.equal(director.apply(1500, camera, car, forward), false);
  assert.ok(camera.position.equals(oldPose));
  director.stop('skip');
  director.start(OPENING, 1450, reason => events.push(['last', reason]));
  assert.equal(director.apply(19450, camera, car, forward), false);
  assert.deepEqual(events, [['first', 'cancel'], ['second', 'skip'], ['last', 'complete']]);
});

test('when the opening reaches its last frame, the existing live camera pose owns the handoff', () => {
  const director = createCinematicDirector();
  const camera = new PerspectiveCamera(61, 2);
  camera.position.set(2, 3, 8);
  camera.lookAt(0, 0, -15);
  const before = camera.position.clone(), rotation = camera.quaternion.clone();
  const car = new Vector3(), forward = new Vector3(0, 0, -1);
  director.start(OPENING, 0, () => {});
  assert.equal(director.apply(17999.99, camera, car, forward), true);
  assert.ok(camera.position.distanceTo(before) < .01);
  assert.ok(camera.quaternion.angleTo(rotation) < .001);
  assert.ok(Math.abs(camera.fov - 61) < .01);
});

test('a portrait or narrow fold composition pulls back without changing its authored lens', () => {
  const landscape = new PerspectiveCamera(57, 16 / 9), portrait = new PerspectiveCamera(57, 390 / 844);
  const car = new Vector3(), forward = new Vector3(0, 0, -1);
  const director = createCinematicDirector();
  director.start(OPENING, 0, () => {});
  director.apply(5500, landscape, car, forward);
  director.apply(5500, portrait, car, forward);
  assert.ok(portrait.position.distanceTo(car) > landscape.position.distanceTo(car) * 1.25);
  assert.equal(portrait.fov, landscape.fov);
});

test('the render adapter restores the live camera even when drawing throws', () => {
  const director = createCinematicDirector();
  const camera = new PerspectiveCamera(62, .5);
  camera.position.set(2, 3, 8);
  camera.setViewOffset(.5, 1, 0, .18, .5, 1);
  const before = camera.position.clone(), rotation = camera.quaternion.clone();
  director.start(OPENING, 1000, () => {});
  assert.throws(() => director.draw(1500, camera, new Vector3(), new Vector3(0, 0, -1), () => {
    assert.equal(camera.view.enabled, false);
    throw new Error('GPU context');
  }), /GPU context/);
  assert.ok(camera.position.equals(before));
  assert.ok(camera.quaternion.equals(rotation));
  assert.equal(camera.fov, 62);
  assert.equal(camera.view.enabled, true);
});

test('Awakening frames the front blade as a macro, not the whole showroom car', () => {
  const d = createCinematicDirector();
  const origin = new Vector3(0, 0.06, 0), facing = new Vector3(0, 0, -1);
  const carBlade = new Vector3(.49, .06 + .622, -2.514);
  const rear = new Vector3(.78, .56, 2.39);
  for (const aspect of [16 / 9, 390 / 844]) {
    const camera = new PerspectiveCamera(50, aspect);
    d.start(OPENING, 0, () => {});
    assert.equal(d.apply(900, camera, origin, facing), true);
    camera.updateMatrixWorld();
    const lampOnScreen = carBlade.clone().project(camera);
    assert.ok(Math.abs(lampOnScreen.x) < .3 && Math.abs(lampOnScreen.y) < .25, 'blade is the focal point');
    const rearOnScreen = rear.clone().project(camera);
    assert.ok(Math.abs(rearOnScreen.x) > 1 || Math.abs(rearOnScreen.y) > 1, 'rear is outside this macro');
    assert.ok(camera.position.y < .86, 'the light blade is seen from bumper height');
  }
});

test('Tokyo tracking and drift keep the car inside phone and desktop crops', () => {
  const origin = new Vector3(), forward = new Vector3(0, 0, -1);
  const corners = [-.98, .98].flatMap(x => [.33, 1.1].flatMap(y =>
    [-2.50, 2.40].map(z => new Vector3(x, y, z))));
  for (const aspect of [16 / 9, 390 / 844]) {
    const camera = new PerspectiveCamera(50, aspect);
    for (const ms of [...[.08, .48, .86].map(share => openingAt('06-tokyo-night', share)), ...[.01, .43, .92].map(share => openingAt('07-drift', share))]) {
      const director = createCinematicDirector();
      director.start(OPENING, 0, () => {});
      assert.ok(director.apply(ms, camera, origin, forward));
      camera.updateMatrixWorld();
      for (const corner of corners) {
        const point = corner.clone().project(camera);
        assert.ok(Math.abs(point.x) < .96 && Math.abs(point.y) < .92, `car cropped at ${ms}ms aspect ${aspect}: ${point.toArray()}`);
      }
    }
  }
});

test('the title shot shows the car receding before the separate Home handoff', () => {
  const director = createCinematicDirector(), camera = new PerspectiveCamera(54, 16 / 9);
  director.start(OPENING, 0, () => {});
  director.apply(openingAt('11-logo-reveal', .25), camera, new Vector3(), new Vector3(0, 0, -1));
  assert.equal(director.shot, '11-logo-reveal');
  assert.ok(camera.position.z > 5, 'camera is behind the vehicle');
});

test('the skyline pullback shows the location without reducing the car to a distant speck', () => {
  const director = createCinematicDirector(), camera = new PerspectiveCamera(54, 16 / 9);
  director.start(OPENING, 0, () => {});
  director.apply(openingAt('10-skyline-reveal', .45), camera, new Vector3(), new Vector3(0, 0, -1));
  assert.equal(director.shot, '10-skyline-reveal');
  camera.updateMatrixWorld();
  const extremes = [-1, 1].flatMap(x => [-2.5, 2.5].map(z => new Vector3(x, .6, z).project(camera).x));
  assert.ok(Math.max(...extremes) - Math.min(...extremes) > .18, 'the moving car remains clearly identifiable');
  assert.ok(camera.position.y > 4 && camera.position.y < 13, 'aerial view retains the skyline and coast rather than looking straight down');
});


test('the low starting grid truck keeps the whole car inside wide and compact panes throughout the shot', () => {
  const grid = PRE_RACE.find(shot => shot.id === '17-starting-grid');
  const origin = new Vector3(), forward = new Vector3(0, 0, -1);
  const hull = [-1.1, 1.1].flatMap(x => [0, 1.4].flatMap(y =>
    [-2.58, 2.47].map(z => new Vector3(x, y, z))));
  for (const aspect of [1440 / 900, 390 / 844, 320 / 740, 438 / 700, 820 / 1180, 21 / 9]) {
    const d = createCinematicDirector(), camera = new PerspectiveCamera(50, aspect);
    d.start([grid], 0, () => {});
    for (let ms = 0; ms < grid.ms; ms += 10) {
      assert.ok(d.apply(ms, camera, origin, forward));
      camera.updateMatrixWorld();
      const points = hull.map(p => p.clone().project(camera));
      for (const p of points) {
        assert.ok(Math.abs(p.x) < .94 && Math.abs(p.y) < .92, `grid car cropped at ${ms}ms in aspect ${aspect}: ${p.toArray()}`);
      }
      const xs = points.map(p => p.x);
      assert.ok(Math.max(...xs) - Math.min(...xs) > .43, 'preserve a prominent, low car silhouette');
      if (aspect >= 1.6) assert.ok(camera.position.y < 2, 'desktop stays close to wheel height');
    }
  }
});

test('the grid car clears active fold panes and restores the live projection', () => {
  const grid = PRE_RACE.find(shot => shot.id === '17-starting-grid');
  const origin = new Vector3(), forward = new Vector3(0, 0, -1);
  for (const [width, height, pane, liveShift] of [
    [900, 700, { x: 462 / 900, y: 0, width: 438 / 900, height: 1 }, [-.18, 0]],
    [620, 840, { x: 0, y: 0, width: 1, height: 408 / 840 }, [0, .20]],
  ]) {
    const camera = new PerspectiveCamera(52, width / height);
    camera.setViewOffset(camera.aspect, 1, liveShift[0] * camera.aspect, liveShift[1], camera.aspect, 1);
    const live = { ...camera.view };
    const d = createCinematicDirector();
    d.start([grid], 0, () => {});
    for (const t of [0, 200, 400, 600, 799]) {
      d.draw(t, camera, origin, forward, () => {
        camera.updateMatrixWorld();
        for (const x of [-1.1, 1.1]) for (const y of [0, 1.4]) for (const z of [-2.58, 2.47]) {
          const p = new Vector3(x, y, z).project(camera);
          const screenX = (1 + p.x) / 2, screenY = (1 - p.y) / 2;
          assert.ok(screenX > pane.x + .015 && screenX < pane.x + pane.width - .015);
          assert.ok(screenY > pane.y + .015 && screenY < pane.y + pane.height - .015);
        }
      }, pane);
      assert.deepEqual(camera.view, live);
      assert.equal(camera.fov, 52);
    }
  }
});

test('the starting-grid truck stays on the outside of either official grid lane', () => {
  const origin = new Vector3(), forward = new Vector3(0, 0, -1);
  for (const lane of [-2.5, 2.5]) {
    const camera = new PerspectiveCamera(50, 1.6), d = createCinematicDirector();
    d.start(PRE_RACE, 0, () => {});
    // The detail beat (18) continues the outside pass, so it shares the outside lane with the low truck.
    for (const t of [1060, 1450, 1840, 2200]) d.draw(t, camera, origin, forward, () => {
      assert.equal(Math.sign(camera.position.x), Math.sign(lane), 'keep the same-row rival behind the player');
      assert.ok(camera.position.y < 2, 'retain the low camera');
    }, undefined, lane);
    for (const t of [650]) d.draw(t, camera, origin, forward, () => {
      assert.ok(camera.position.x < 0, 'do not mirror the adjacent aerial shot');
    }, undefined, lane);
  }
});

test('finish film keeps the car in portrait and both active fold panes without changing the live camera', async () => {
  const shotsModule = await import('../src/cinematic-shots.ts');
  const { POST_RACE, finishShotsForViewport } = shotsModule;
  assert.equal(finishShotsForViewport(1440 / 900, false), POST_RACE);
  const edgeCases = [
    [320, 740, undefined],
    [390, 844, undefined],
    [900, 700, { x: 462 / 900, y: 0, width: 438 / 900, height: 1 }, [-.18, 0]],
    [620, 840, { x: 0, y: 0, width: 1, height: 408 / 840 }, [0, .20]],
    [900, 700, { x: 462 / 900, y: 0, width: 438 / 900, height: 1 }],
    [900, 700, { x: 0, y: 0, width: 438 / 900, height: 1 }],
    [620, 840, { x: 0, y: 0, width: 1, height: 408 / 840 }],
    [620, 840, { x: 0, y: 432 / 840, width: 1, height: 408 / 840 }],
  ];
  const origin = new Vector3(), forward = new Vector3(0, 0, -1);
  const windowOf = shots => shots.map(({id,ms}) => [id,ms]);
  for (const [w,h,pane,liveShift] of edgeCases) {
    const camera = new PerspectiveCamera(57, w/h), director = createCinematicDirector();
    camera.position.set(3, 2.5, 10);
    camera.lookAt(origin);
    // Every variant now eases out of the live frame, so a fold starts on the live fold projection (foldable-viewport.ts).
    if (liveShift) camera.setViewOffset(camera.aspect, 1, liveShift[0] * camera.aspect, liveShift[1], camera.aspect, 1);
    const live = camera.view ? { ...camera.view } : null;
    const original = camera.position.clone();
    const shots = finishShotsForViewport(camera.aspect, Boolean(pane));
    assert.deepEqual(windowOf(shots),windowOf(POST_RACE));
    director.start(shots, 0, () => {});
    const area=pane ?? {x:0,y:0,width:1,height:1};
    for (let t=0;t<3500;t+=25) {
      director.draw(t,camera,origin,forward,()=>{
        // Adapting to a tall pane must not scale the sideways tracking move
        // out into the roadside scenery. Fit the car mainly along the road.
        assert.ok(camera.position.x > 0 && camera.position.x < 8.25,
          `finish camera left the authored road-side envelope at ${w}×${h}, ${t}ms: ${camera.position.x}`);
        camera.updateMatrixWorld();
        for (const x of [-1.1,1.1]) for (const y of [0,1.4]) for (const z of [-2.58,2.47]) {
          const p=new Vector3(x,y,z).project(camera), sx=(1+p.x)/2, sy=(1-p.y)/2;
          assert.ok(sx>area.x+.01 && sx<area.x+area.width-.01 && sy>area.y+.01 && sy<area.y+area.height-.01,
            `finish car left usable frame at ${w}×${h}, ${t}ms: ${sx},${sy}`);
        }
      },pane);
      assert.deepEqual(camera.view,live);
      assert.ok(camera.position.equals(original));
      assert.equal(camera.fov,57);
    }
  }
});

test('the desktop title uses a centered full frame and restores the cropped Home view', () => {
  const director = createCinematicDirector(), camera = new PerspectiveCamera(55, 1.6, .1, 100);
  camera.setViewOffset(1600, 1000, 120, 75, 1360, 850);
  const liveView = { ...camera.view }, liveProjection = camera.projectionMatrix.clone();
  director.start(OPENING, 0, () => {});
  director.draw(openingAt('11-logo-reveal', .5), camera, new Vector3(), new Vector3(0, 0, -1), () => {
    assert.equal(director.shot, '11-logo-reveal');
    assert.notEqual(camera.view?.enabled, true);
    assert.ok(camera.projectionMatrix.equals(new PerspectiveCamera(camera.fov, camera.aspect, camera.near, camera.far).projectionMatrix));
  }, { x: 0, y: 0, width: 1, height: 1 });
  assert.deepEqual(camera.view, liveView);
  assert.ok(camera.projectionMatrix.equals(liveProjection));
});

test('the title reveal keeps its car in the same fold pane as the title', () => {
  const pane = { x: 462 / 900, y: 0, width: 438 / 900, height: 1 };
  const c = new PerspectiveCamera(50, 900 / 700), d = createCinematicDirector();
  c.setViewOffset(c.aspect, 1, -.18 * c.aspect, 0, c.aspect, 1);
  const live = { ...c.view }, origin = new Vector3(), forward = new Vector3(0, 0, -1);
  d.start(OPENING,0,()=>{});
  for (const t of [15000, 15450, 15950, 16350]) {
    d.draw(t,c,origin,forward,()=>{
      c.updateMatrixWorld();
      for (const x of [-1.1,1.1]) for (const y of [0,1.4]) for (const z of [-2.58,2.47]) {
        const p = new Vector3(x,y,z).project(c), screenX = (p.x+1)/2;
        assert.ok(screenX>pane.x+.015 && screenX<pane.x+pane.width-.015);
      }
    },pane);
    assert.deepEqual(c.view,live);
  }
});

test('Tokyo arrival looks down the lit corridor while keeping the car in the active pane', () => {
  const shot = OPENING.find(item => item.id === '06-tokyo-night');
  assert.ok(shot.from.target[2] >= 3 && shot.to.target[2] >= 3, 'frame the road ahead, not the lateral skyline');
  const full = { x: 0, y: 0, width: 1, height: 1 };
  for (const [aspect, pane] of [
    [1440 / 900, full], [390 / 844, full],
    [900 / 700, { x: 462 / 900, y: 0, width: 438 / 900, height: 1 }],
    [620 / 840, { x: 0, y: 0, width: 1, height: 408 / 840 }],
  ]) {
    const camera = new PerspectiveCamera(50, aspect), d = createCinematicDirector();
    const origin = new Vector3(), forward = new Vector3(0, 0, -1);
    d.start([shot], 0, () => {});
    for (const t of [0, .2, .5, .72, .999].map(share => shot.ms * share)) d.draw(t, camera, origin, forward, () => {
      camera.updateMatrixWorld(true);
      for (const x of [-1.12, 1.12]) for (const y of [0, 1.4]) for (const z of [-2.58, 2.47]) {
        const p = new Vector3(x, y, z).project(camera), sx = (p.x + 1) / 2, sy = (1 - p.y) / 2;
        assert.ok(sx > pane.x + .015 && sx < pane.x + pane.width - .015);
        assert.ok(sy > pane.y + .015 && sy < pane.y + pane.height - .015);
      }
    }, pane === full ? undefined : pane);
  }
});

test('the early reveal and orbit follow the storyboard nose-right direction', () => {
  const origin = new Vector3(), facing = new Vector3(0, 0, -1);
  const nose = new Vector3(0, .58, -2.45), tail = new Vector3(0, .58, 2.35);
  for (const aspect of [16 / 9, 390 / 844]) {
    const camera = new PerspectiveCamera(50, aspect);
    const director = createCinematicDirector();
    director.start(OPENING, 0, () => {});
    for (const ms of [3700, 5200]) {
      assert.ok(director.apply(ms, camera, origin, facing));
      camera.updateMatrixWorld();
      assert.ok(nose.clone().project(camera).x > tail.clone().project(camera).x, `nose leads right at ${ms}ms and aspect ${aspect}`);
    }
  }
});

test('the starting-grid key angle preserves a visible front three-quarter before the chase cut', () => {
  for (const laneX of [-2.5, 2.5]) {
    const camera = new PerspectiveCamera(46, 1440 / 900);
    const d = createCinematicDirector();
    d.start(PRE_RACE, 0, () => {});
    for (const time of [1200, 1450, 1720]) {
      assert.ok(d.apply(time, camera, new Vector3(), new Vector3(0, 0, -1), undefined, laneX));
      assert.equal(d.shot, '17-starting-grid');
      assert.ok(camera.position.z < -2.7, 'camera stays ahead of the front bumper so the nose is readable');
      assert.ok(Math.abs(camera.position.x) > 5, 'stay outside the grid lane, clear of the same-row rival');
    }
  }
});

test('the Coast lift-off holds the storyboard rear quarter at bumper height as the car points screen right', () => {
  for (const aspect of [1.6, 390 / 844]) {
    const camera = new PerspectiveCamera(51, aspect);
    const d = createCinematicDirector(), origin = new Vector3(0, 3, 0);
    d.start(OPENING, 0, () => {});
    for (const ms of [.12, .5, .9].map(share => openingAt('09-rocket-flight', share))) {
      assert.ok(d.apply(ms, camera, origin, new Vector3(0, 0, -1)));
      assert.equal(d.shot, '09-rocket-flight');
      camera.updateMatrixWorld();
      const back = new Vector3(0, 3.55, 2.45).project(camera);
      const nose = new Vector3(0, 3.55, -2.5).project(camera);
      assert.ok(nose.x > back.x + .1, 'lift into the right half as in the concept');
      assert.ok(camera.position.y - origin.y < 1.3, 'show the rising silhouette from near bumper height');
      assert.ok(camera.position.z > 4, 'keep the exhaust outlets facing the camera');
    }
  }
});

test('wide Coast takeoff moves closer while preserving the original compact pose and flight join', () => {
  const start = openingAt('09-rocket-flight'), end = openingAt('10-skyline-reveal');
  const original = OPENING.map(shot => ({ ...shot, wideHero: undefined }));
  const origin = new Vector3(0, 3, 0), forward = new Vector3(0, 0, -1);
  const corners = [-1.1, 1.1].flatMap(x => [3, 4.4].flatMap(y =>
    [-2.58, 2.47].map(z => new Vector3(x, y, z))));
  const frame = (time, aspect, pane, shots = OPENING) => {
    const camera = new PerspectiveCamera(52, aspect);
    const director = createCinematicDirector();
    director.start(shots, 0, () => {});
    return director.draw(time, camera, origin, forward, () => {
      camera.updateMatrixWorld();
      return {
        x: corners.map(point => (point.clone().project(camera).x + 1) / 2),
        pose: [...camera.position.toArray(), ...camera.quaternion.toArray(), camera.fov],
        projection: [...camera.projectionMatrix.elements],
      };
    }, pane);
  };
  const mid = (start + end) / 2;
  const { x } = frame(mid, 1440 / 900);
  assert.ok(Math.max(...x) - Math.min(...x) >= .4, 'feature the car over two fifths of the wide frame');
  assert.ok((Math.min(...x) + Math.max(...x)) / 2 >= .6, 'lead into the right of frame');
  assert.ok(x.every(value => value > .025 && value < .975), 'retain the full car');
  assert.deepEqual(frame(start, 1.6), frame(start, 1.6, undefined, original));
  const before = frame(end - .001, 1.6), after = frame(end, 1.6);
  assert.ok(before.pose.every((value, i) => Math.abs(value - after.pose[i]) < 1e-6), 'no seam into the crane');
  for (const [aspect, pane] of [
    [390 / 844, undefined],
    [320 / 568, undefined],
    [900 / 700, { x: 462 / 900, y: 0, width: 438 / 900, height: 1 }],
    [620 / 840, { x: 0, y: 0, width: 1, height: 408 / 840 }],
  ]) for (const share of [.06, .3, .5, .7, .94]) {
    const time = start + (end - start) * share;
    assert.deepEqual(frame(time, aspect, pane), frame(time, aspect, pane, original));
  }
});

test('portrait grid reframes toward the nose rather than pulling sideways off the road', () => {
  const camera = new PerspectiveCamera(46, 390 / 844);
  const director = createCinematicDirector();
  director.start(PRE_RACE, 0, () => {});
  for (const laneX of [-2.5, 2.5]) for (const time of [1150, 1450, 1800]) {
    assert.ok(director.apply(time, camera, new Vector3(), new Vector3(0, 0, -1), undefined, laneX));
    assert.ok(Math.abs(camera.position.x) < 9, 'retain the road under the protagonist on a portrait screen');
    assert.ok(camera.position.z < -5, 'reframe by moving forward of the grid instead');
  }
});

test('the lift-off leaves room for the Coast at left and keeps the full car in narrow framing', () => {
  for (const [width, height, pane] of [
    [1440, 900], [390, 844], [320, 740],
    [900, 700, { x: 462 / 900, y: 0, width: 438 / 900, height: 1 }],
    [620, 840, { x: 0, y: 0, width: 1, height: 408 / 840 }],
  ]) {
    const origin = new Vector3(0, 3, 0), camera = new PerspectiveCamera(52, width / height);
    const director = createCinematicDirector();
    director.start(OPENING, 0, () => {});
    for (const ms of [.06, .5, .99].map(share => openingAt('09-rocket-flight', share))) director.draw(ms, camera, origin, new Vector3(0, 0, -1), () => {
      camera.updateMatrixWorld();
      const points = [-1.1, 1.1].flatMap(x => [3, 4.4].flatMap(y =>
        [-2.58, 2.47].map(z => new Vector3(x, y, z).project(camera))));
      const xs = points.map(p => (1 + p.x) / 2), ys = points.map(p => (1 - p.y) / 2);
      const left = pane?.x ?? 0, top = pane?.y ?? 0, w = pane?.width ?? 1, h = pane?.height ?? 1;
      assert.ok(Math.min(...xs) > left + .025 && Math.max(...xs) < left + w - .025, `width ${width} at ${ms}: ${xs}`);
      assert.ok(Math.min(...ys) > top + .025 && Math.max(...ys) < top + h - .025);
      if (width >= 1440) assert.ok((Math.max(...xs) + Math.min(...xs)) / 2 > .53, 'car lives in the right half of the shot');
    }, pane);
  }
});

test('the low Coast flight camera stays inside the near guardrail when the car just lifts off', () => {
  const camera = new PerspectiveCamera(51, 390 / 844);
  const d = createCinematicDirector();
  d.start(OPENING, 0, () => {});
  for (const ms of [0, .06, .25].map(share => openingAt('09-rocket-flight', share))) {
    assert.ok(d.apply(ms, camera, new Vector3(), new Vector3(0, 0, -1)));
    assert.ok(camera.position.x <= 8.5, 'a portrait crop cannot pull the lens outside the track before the car has cleared the rail');
  }
});

test('the Tokyo drift tracks the rear quarter without cropping the car in an active pane', () => {
  const origin = new Vector3(), forward = new Vector3(0, 0, -1);
  const corners = [-1.1, 1.1].flatMap(x => [0, 1.4].flatMap(y =>
    [-2.58, 2.47].map(z => new Vector3(x, y, z))));
  for (const [width, height, pane] of [
    [1440, 900], [390, 844], [844, 390],
    [900, 700, {x: 462 / 900, y: 0, width: 438 / 900, height: 1}],
    [620, 840, {x: 0, y: 0, width: 1, height: 408 / 840}],
  ]) {
    const camera = new PerspectiveCamera(50, width / height), director = createCinematicDirector();
    director.start(OPENING, 0, () => {});
    for (const ms of [.05, .4, .7, .99].map(share => openingAt('07-drift', share))) director.draw(ms, camera, origin, forward, () => {
      assert.equal(director.shot, '07-drift');
      assert.ok(camera.position.z > 4.9, 'rear tires and tread remain visible for the drift');
      camera.updateMatrixWorld();
      for (const corner of corners) {
        const p = corner.clone().project(camera), x = (1 + p.x) / 2, y = (1 - p.y) / 2;
        const left = pane?.x ?? 0, top = pane?.y ?? 0, w = pane?.width ?? 1, h = pane?.height ?? 1;
        assert.ok(x > left + .024 && x < left + w - .024, `width ${width} at ${ms}: ${x}`);
        assert.ok(y > top + .024 && y < top + h - .024);
      }
    }, pane);
  }
});

test('lighting follows only submitted frames and clears when playback stops', () => {
  const director = createCinematicDirector();
  const camera = new PerspectiveCamera(), car = new Vector3(), forward = new Vector3(0, 0, -1);
  director.start(OPENING, 1000, () => {});
  assert.equal(director.presentedElapsed, null);
  director.apply(7000, camera, car, forward);
  assert.equal(director.presentedElapsed, null);
  director.draw(7000, camera, car, forward, () => {});
  assert.equal(director.presentedElapsed, 6000);
  assert.throws(() => director.draw(7100, camera, car, forward, () => { throw new Error('render'); }), /render/);
  assert.equal(director.presentedElapsed, 6000);
  director.stop('skip');
  assert.equal(director.presentedElapsed, null);
});

test('wide and phone portrait finish start in the existing driving rig and ease into a rear-quarter camera', async () => {
  const { finishShotsForViewport } = await import('../src/cinematic-shots.ts');
  const origin = new Vector3(), forward = new Vector3(0, 0, -1);
  for (const aspect of [1.6, 844/390, 21/9, 390/844]) {
    const camera = new PerspectiveCamera(57, aspect), director = createCinematicDirector();
    camera.position.set(0, 2.5, 9);
    camera.lookAt(0, .9, -8);
    const baseline = { eye: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov, view: camera.view && { ...camera.view } };
    director.start(finishShotsForViewport(aspect, false), 0, () => {});
    director.draw(0, camera, origin, forward, () => {
      assert.ok(camera.position.distanceTo(baseline.eye) < .001);
      assert.ok(camera.quaternion.angleTo(baseline.q) < .001);
      assert.equal(camera.fov, baseline.fov);
      assert.deepEqual(camera.view, baseline.view);
    });
    let previous = baseline.eye;
    for (let ms = 20; ms <= 480; ms += 20) {
      director.draw(ms, camera, origin, forward, () => {
        assert.ok(camera.position.distanceTo(previous) < 2, 'no jump between adjacent film frames');
        previous = camera.position.clone();
      });
      assert.deepEqual(camera.view, baseline.view);
    }
    assert.ok(previous.distanceTo(baseline.eye) > 3);
  }
});

test('flight, aerial and title cameras share a continuous sightline on Coast', async () => {
  const { OPENING } = await import('../src/cinematic-shots.ts');
  const find = id => OPENING.find(shot => shot.id === id);
  const flight = find('09-rocket-flight'), aerial = find('10-skyline-reveal'), title = find('11-logo-reveal');
  assert.deepEqual(flight.to, aerial.from, 'close flight keeps its last view as the crane starts');
  assert.deepEqual(aerial.to, title.from, 'title continues the settled aerial line');
  assert.equal(flight.compactClearance, aerial.compactClearance);
  assert.equal(aerial.compactClearance, title.compactClearance);
  assert.equal(flight.keepRoadSide, aerial.keepRoadSide);
  assert.equal(aerial.keepRoadSide, title.keepRoadSide);
  assert.ok(aerial.via.eye[1] > Math.max(aerial.from.eye[1], aerial.to.eye[1]) + 3, 'the wide aerial actually climbs before the title');
  assert.equal(title.dipOnEntry, undefined, 'stay on the same scene without covering a fake cut');
});

test('the Home arrival uses the existing live camera from its first frame', async () => {
  const { OPENING } = await import('../src/cinematic-shots.ts');
  const home = OPENING.find(shot => shot.id === '12-main-menu');
  const director = createCinematicDirector();
  const camera = new PerspectiveCamera(52, 390 / 844);
  camera.position.set(4, 2.8, 10);
  camera.lookAt(0, 1.2, 0);
  camera.setViewOffset(390, 844, -38, 0, 390, 844);
  const position = camera.position.clone(), rotation = camera.quaternion.clone(), lens = camera.fov;
  const projection = camera.projectionMatrix.clone();
  director.start([home], 0, () => {});
  for (const ms of [0, 240, 800, 1500]) {
    director.draw(ms, camera, new Vector3(), new Vector3(0, 0, -1), () => {
      assert.ok(camera.position.equals(position));
      assert.ok(camera.quaternion.equals(rotation));
      assert.equal(camera.fov, lens);
      assert.ok(camera.projectionMatrix.equals(projection), 'retain the real Home view shift');
    });
  }
});

test('Tokyo keeps the drift camera sightline while accelerating into Nitro', () => {
  const drift = OPENING.find(shot => shot.id === '07-drift');
  const nitro = OPENING.find(shot => shot.id === '08-nitro');
  assert.deepEqual(drift.to, nitro.from, 'the same car and shot line carry the action across the beat');
  assert.equal(drift.compactClearance, nitro.compactClearance);
  assert.equal(drift.keepRoadSide, nitro.keepRoadSide);
  for (const aspect of [16 / 9, 390 / 844, 438 / 700]) {
    const camera = new PerspectiveCamera(54, aspect);
    const director = createCinematicDirector();
    director.start(OPENING, 0, () => {});
    const car = new Vector3(), forward = new Vector3(0, 0, -1), before = new Vector3(), after = new Vector3();
    director.apply(openingAt('08-nitro') - 1, camera, car, forward);
    camera.getWorldDirection(before);
    director.apply(openingAt('08-nitro'), camera, car, forward);
    camera.getWorldDirection(after);
    assert.ok(before.dot(after) > .999, 'no hard angle change at boost');
    director.apply(openingAt('08-nitro', .7), camera, car, forward);
    const shot = camera.getWorldDirection(after);
    assert.ok(shot.z < -.85, 'the view turns forward to show the road and Nitro trail');
  }
});

test('the studio pulls back from the wheel and flows into the hero orbit', () => {
  const wheel = OPENING.find(shot => shot.id === '02-wheel-detail');
  const reveal = OPENING.find(shot => shot.id === '03-vehicle-reveal');
  const orbit = OPENING.find(shot => shot.id === '04-orbital-camera');
  assert.deepEqual(wheel.to, reveal.from);
  assert.deepEqual(reveal.to, orbit.from);
  assert.ok(reveal.via.fov > wheel.to.fov, 'pull back to a recognizable whole-car reveal');
  assert.ok(orbit.via.eye[1] > reveal.to.eye[1] + 1, 'rise into the original orbital angle');
  const director = createCinematicDirector(), camera = new PerspectiveCamera(44, 16 / 9);
  const car = new Vector3(), forward = new Vector3(0, 0, -1);
  director.start(OPENING, 0, () => {});
  for (const after of [openingAt('03-vehicle-reveal'), openingAt('04-orbital-camera')]) {
    const before = after - 1;
    director.apply(before, camera, car, forward);
    const eye = camera.position.clone(), rotation = camera.quaternion.clone();
    director.apply(after, camera, car, forward);
    assert.ok(camera.position.distanceTo(eye) < .015);
    assert.ok(camera.quaternion.angleTo(rotation) < .015);
  }
});

test('the wheel-to-car reveal pulls back once, without reversing or narrowing before the orbit', () => {
  const car = new Vector3(), forward = new Vector3(0, 0, -1);
  for (const [aspect, pane] of [
    [1440 / 900, undefined], [390 / 844, undefined],
    [900 / 700, { x: 462 / 900, y: 0, width: 438 / 900, height: 1 }],
    [620 / 840, { x: 0, y: 0, width: 1, height: 408 / 840 }],
  ]) {
    const director = createCinematicDirector(), camera = new PerspectiveCamera(44, aspect);
    director.start(OPENING, 0, () => {});
    let distance = 0, fov = 0;
    for (let i = 0; i <= 60; i++) {
      const t = openingAt('03-vehicle-reveal', i / 60);
      director.draw(t, camera, car, forward, () => {
        const pulledBack = camera.position.distanceTo(car);
        assert.ok(pulledBack >= distance - 1e-8, `camera reversed at ${i}/60, aspect ${aspect}`);
        assert.ok(camera.fov >= fov - 1e-8, `lens narrowed at ${i}/60, aspect ${aspect}`);
        distance = pulledBack; fov = camera.fov;
      }, pane);
    }
    assert.ok(fov >= 39, 'the shared orbit starts from the full-car lens');
  }
});

test('the full car has breathing room during the narrow studio reveal and orbit', () => {
  const pane = { x: 462 / 900, y: 0, width: 438 / 900, height: 1 };
  const hull = [-1.05, 1.05].flatMap(x => [0, 1.25].flatMap(y =>
    [-2.5, 2.5].map(z => new Vector3(x, y, z))));
  for (const [aspect, active] of [[390 / 844, undefined], [320 / 700, undefined], [900 / 700, pane]]) {
    const camera = new PerspectiveCamera(48, aspect);
    const director = createCinematicDirector();
    director.start(OPENING, 0, () => {});
    const min = active ? active.x * 2 - 1 + .025 : -.94;
    const max = active ? (active.x + active.width) * 2 - 1 - .025 : .94;
    // The whole reveal after the wheel macro, and the whole orbit down to its rear-quarter settle.
    for (const ms of [...[.5, .75, .99].map(share => openingAt('03-vehicle-reveal', share)), ...[.01, .2, .4, .5, .6, .7, .8, .99].map(share => openingAt('04-orbital-camera', share))]) {
      director.draw(ms, camera, new Vector3(), new Vector3(0, 0, -1), () => {
        camera.updateMatrixWorld();
        const x = hull.map(p => p.clone().project(camera).x);
        assert.ok(Math.min(...x) >= min && Math.max(...x) <= max, `clipped in studio at ${ms}, aspect ${aspect}: ${x}`);
      }, active);
    }
  }
});

test('folded finish eases the existing driving frame and optical centre together', async () => {
  const { finishShotsForViewport } = await import('../src/cinematic-shots.ts');
  const origin = new Vector3(), forward = new Vector3(0, 0, -1);
  for (const [w, h, pane, liveLeft, liveTop] of [
    [900, 700, { x: 462/900, y: 0, width: 438/900, height: 1 }, -.18, 0],
    [620, 840, { x: 0, y: 0, width: 1, height: 408/840 }, 0, .20],
  ]) {
    const camera = new PerspectiveCamera(57, w/h), director = createCinematicDirector();
    camera.position.set(0, 2.5, 9);
    camera.lookAt(0, .9, -8);
    camera.setViewOffset(camera.aspect, 1, liveLeft * camera.aspect, liveTop, camera.aspect, 1);
    const liveEye = camera.position.clone(), liveProjection = camera.projectionMatrix.clone(), liveView = {...camera.view};
    director.start(finishShotsForViewport(camera.aspect, true), 0, () => {});
    let last = null;
    for (let t = 0; t <= 460; t += 20) director.draw(t, camera, origin, forward, () => {
      if (!t) {
        assert.ok(camera.position.equals(liveEye));
        assert.ok(camera.projectionMatrix.equals(liveProjection));
      } else {
        assert.ok(camera.position.distanceTo(last.eye) < 2);
        assert.ok(Math.abs(camera.view.offsetX - last.x) < .015);
        assert.ok(Math.abs(camera.view.offsetY - last.y) < .015);
      }
      last = { eye: camera.position.clone(), x: camera.view.offsetX, y: camera.view.offsetY };
    }, pane);
    const authored = createCinematicDirector(), cameraAtHandoff = new PerspectiveCamera(57, w/h);
    authored.start(finishShotsForViewport(camera.aspect, true), 0, () => {});
    authored.apply(460, cameraAtHandoff, origin, forward, pane);
    assert.ok(last.eye.distanceTo(cameraAtHandoff.position) < 1e-9, 'entry ends at the authored film pose');
    assert.ok(Math.abs(last.x - (.5 - pane.x - pane.width / 2) * camera.aspect) < 1e-9);
    assert.ok(Math.abs(last.y - (.5 - pane.y - pane.height / 2)) < 1e-9);
    assert.deepEqual(camera.view, liveView);
    assert.ok(camera.projectionMatrix.equals(liveProjection));
  }
});

test('the front wheel is readable before the midpoint of the opening close-up', () => {
  const axle = new Vector3(1.08, .46, -1.29);
  const tire = [-.36, .36].map(z => axle.clone().add(new Vector3(0, 0, z)));
  for (const aspect of [390 / 844, 16 / 9]) {
    const camera = new PerspectiveCamera(45, aspect), director = createCinematicDirector();
    director.start(OPENING, 0, () => {});
    for (const share of [.48, .55, .7, .9]) {
      director.draw(openingAt('02-wheel-detail', share), camera, new Vector3(), new Vector3(0, 0, -1), () => {
        camera.updateMatrixWorld();
        const x = axle.clone().project(camera).x;
        const edges = tire.map(point => point.clone().project(camera).x);
        assert.ok(Math.abs(x) < .34 && edges.every(e => Math.abs(e) < .9), `wheel remains readable at ${share}, aspect ${aspect}: ${x}, ${edges}`);
      });
    }
    const sample = time => director.draw(time, camera, new Vector3(), new Vector3(0, 0, -1), () => camera.position.clone());
    const enter = openingAt('02-wheel-detail'), leave = openingAt('03-vehicle-reveal');
    assert.ok(sample(enter).distanceTo(sample(enter + 1)) < .003, 'fender glide leaves the lamp without a jump');
    assert.ok(sample(leave).distanceTo(sample(leave - 1)) < .003, 'the last close-up joins the wide pullback');
  }
});
