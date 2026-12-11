import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { createCinematicDirector } from '../src/cinematic-director.ts';
import { OPENING, PRE_RACE, sampleCinematic } from '../src/cinematic-shots.ts';

test('the opening owns exactly 18 seconds with all twelve shots in order', () => {
  assert.equal(OPENING.length, 12);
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
    for (const ms of [7300, 7800, 8280, 8460, 8990, 9600]) {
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
  director.apply(15_700, camera, new Vector3(), new Vector3(0, 0, -1));
  assert.equal(director.shot, '11-logo-reveal');
  assert.ok(camera.position.z > 5, 'camera is behind the vehicle');
});

test('the skyline pullback shows the location without reducing the car to a distant speck', () => {
  const director = createCinematicDirector(), camera = new PerspectiveCamera(54, 16 / 9);
  director.start(OPENING, 0, () => {});
  director.apply(13_950, camera, new Vector3(), new Vector3(0, 0, -1));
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
    for (const t of [1060, 1450, 1840]) d.draw(t, camera, origin, forward, () => {
      assert.equal(Math.sign(camera.position.x), Math.sign(lane), 'keep the same-row rival behind the player');
      assert.ok(camera.position.y < 2, 'retain the low camera');
    }, undefined, lane);
    for (const t of [650, 2200]) d.draw(t, camera, origin, forward, () => {
      assert.ok(camera.position.x < 0, 'do not mirror the adjacent aerial and chase shots');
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
    [900, 700, { x: 462 / 900, y: 0, width: 438 / 900, height: 1 }],
    [620, 840, { x: 0, y: 0, width: 1, height: 408 / 840 }],
  ];
  const origin = new Vector3(), forward = new Vector3(0, 0, -1);
  const windowOf = shots => shots.map(({id,ms}) => [id,ms]);
  for (const [w,h,pane] of edgeCases) {
    const camera = new PerspectiveCamera(57, w/h), director = createCinematicDirector();
    camera.position.set(3, 2.5, 10);
    camera.lookAt(origin);
    const original = camera.position.clone();
    const shots = finishShotsForViewport(camera.aspect, Boolean(pane));
    assert.deepEqual(windowOf(shots),windowOf(POST_RACE));
    director.start(shots, 0, () => {});
    const area=pane ?? {x:0,y:0,width:1,height:1};
    for (let t=0;t<3500;t+=25) {
      director.draw(t,camera,origin,forward,()=>{
        camera.updateMatrixWorld();
        for (const x of [-1.1,1.1]) for (const y of [0,1.4]) for (const z of [-2.58,2.47]) {
          const p=new Vector3(x,y,z).project(camera), sx=(1+p.x)/2, sy=(1-p.y)/2;
          assert.ok(sx>area.x+.01 && sx<area.x+area.width-.01 && sy>area.y+.01 && sy<area.y+area.height-.01,
            `finish car left usable frame at ${w}×${h}, ${t}ms: ${sx},${sy}`);
        }
      },pane);
      assert.equal(camera.view,null);
      assert.ok(camera.position.equals(original));
      assert.equal(camera.fov,57);
    }
  }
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
    for (const t of [0, 250, 625, 900, 1249]) d.draw(t, camera, origin, forward, () => {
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
