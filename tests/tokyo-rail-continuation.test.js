import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group, Raycaster, Vector3 } from 'three';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { createWorldTourMotion } from '../src/world-tour-motion.js';
import { createSceneryKit, isSolidProp, SCENERY_CHUNK_METRES } from '../src/world-tour-scenery.js';
import { landmarkSafePlan } from '../src/world-tour-scene.js';
import { TOKYO_LINE_SPEED, tokyoRailBridge, tokyoLineTrainCentre } from '../src/tokyo-rail-bridge.ts';
import { tokyoStreamedProp } from '../src/tokyo-rail-line.js';
import { TOKYO_RAIL, TOKYO_RAIL_LINE, TOKYO_TRAIN, tokyoRunOnCentre } from '../src/tokyo-layout.ts';
import { TOKYO_TRAIN_SPEED, tokyoTrainState } from '../src/tokyo-train-motion.ts';
import { trackFrame } from '../src/track-paths.ts';
import { MAX_SPEED, NITRO_CAP_BONUS } from '../src/drive-rules.ts';
import { RACE_CAMERA, rigFov } from '../src/race-camera.ts';
import { NITRO_CHAIN_LIFT, sprintFovOffset, VFX_RANGES } from '../src/vfx-settings.ts';
import { createTokyoRailContinuation, TOKYO_LONGITUDINAL_DRAW_REACH } from '../src/tokyo-rail-continuation.ts';

const crossing = () => Array.from({length: Math.ceil(RACE_TRACKS.tokyo.length / SCENERY_CHUNK_METRES)},
  (_, chunk) => landmarkSafePlan('tokyo', chunk)).flat().filter(isSolidProp).find(item => tokyoRailBridge(item));

test('Tokyo has a modest 72 → 79 km/h service and longer formations without losing encounters', () => {
  const row = tokyoRailBridge(crossing());
  assert.ok(TOKYO_LINE_SPEED > 20 && TOKYO_LINE_SPEED <= 23 && TOKYO_TRAIN_SPEED === TOKYO_LINE_SPEED);
  assert.equal(TOKYO_TRAIN.cars, 4);
  assert.ok(row.cars.length === (row.kind === 'train' ? 3 : 2));
  const seen = [0,0], count = 600;
  // Representative visits, not a train triggered by the player's arrival.
  for (let i = 0; i < count; i++) {
    const seed = 7, time = i * .5;
    if (Math.abs(tokyoLineTrainCentre(row,seed,time)) <= 105 + row.half) seen[0]++;
    const train = tokyoTrainState(seed,time);
    if (train && Math.min(train.head,train.tail) <= TOKYO_RAIL.to+65 && Math.max(train.head,train.tail) >= TOKYO_RAIL.from-65) seen[1]++;
  }
  assert.ok(seen[0] / count > .47 && seen[1] / count > .4, seen.join(','));
});

test('transverse railway has drawn rail geometry beyond both edges of the 3 km camera on fallback', () => {
  const item = crossing(), kit = createSceneryKit();
  try {
    const scene = tokyoStreamedProp(kit, undefined, 'tokyo', item, 'low', true);
    scene.updateMatrixWorld(true);
    const reach = new Box3().setFromObject(scene);
    const home = item.side * item.offset;
    assert.ok(reach.min.x + home < -3000, 'left rail ends within sight');
    assert.ok(reach.max.x + home > 3000, 'right rail ends within sight');
  } finally { kit.dispose(); }
});

test('long rail tails do not keep dense service curves in the camera culling bounds', () => {
  const rail = createTokyoRailContinuation();
  try {
    const curves = rail.root.children.filter(mesh => mesh.name === 'Tokyo rail service curve');
    const extensions = rail.root.children.filter(mesh => mesh.name === 'Tokyo rail distant extension');
    assert.equal(curves.length, 2);
    assert.equal(extensions.length, 2);
    for (const curve of curves) {
      assert.ok(curve.geometry.boundingSphere.radius < 300, 'dense curve bounds must exclude the tangent tail');
      assert.equal(curve.geometry.drawRange.count, 9_000, 'nearby service curves retain their authored detail');
    }
    for (const extension of extensions) {
      assert.ok(extension.geometry.boundingSphere.radius >= TOKYO_LONGITUDINAL_DRAW_REACH / 2, 'tail still reaches beyond the flight view');
      assert.equal(extension.geometry.drawRange.count, 120);
    }
  } finally { rail.dispose(); }
});

test('parallel railway draws the reachable slab at physics height and physical continuation past both 3 km views', () => {
  const kit = createSceneryKit(), parent = new Group();
  const motion = createWorldTourMotion(kit,parent,new Group());
  try {
    motion.update('tokyo',TOKYO_RAIL.from,'low',0,true);
    parent.updateMatrixWorld(true);
    const track = parent.getObjectByName('Tokyo longitudinal rail continuation');
    assert.ok(track?.isGroup, 'missing physical longitudinal rails');
    const centre = station => {
      const { point,right,up } = trackFrame('tokyo',station,true);
      return new Vector3(point.x,point.y,point.z).addScaledVector(new Vector3(...right),tokyoRunOnCentre(station))
        .addScaledVector(new Vector3(...up),TOKYO_TRAIN.height);
    };
    const vertices=track.children[0].geometry.getAttribute('position'), p=new Vector3();
    for (const [station,side] of [[TOKYO_RAIL_LINE.from,-1],[TOKYO_RAIL_LINE.to,1]]) {
      const end=centre(station), tangent=end.clone().sub(centre(station-side*4));
      tangent.y=0;
      const terminal=end.clone().addScaledVector(tangent.normalize(),TOKYO_LONGITUDINAL_DRAW_REACH);
      assert.ok(Array.from({length:vertices.count},(_,i)=>i)
        .some(i=>p.fromBufferAttribute(vertices,i).distanceTo(terminal)<7), 'missing terminal beyond flight view at '+station);
    }
    for (const station of [TOKYO_RAIL.from-55, TOKYO_RAIL.to+55]) {
      const f = trackFrame('tokyo',station,true), lateral = tokyoRunOnCentre(station);
      const x = new Vector3(f.point.x,f.point.y,f.point.z).addScaledVector(new Vector3(...f.right),lateral);
      const up = new Vector3(...f.up);
      const ray = new Raycaster(x.addScaledVector(up,10),up.negate(),0,10);
      const hits = ray.intersectObject(track, true);
      assert.ok(hits.length, 'reachable girder is only simulated at '+station);
      assert.ok(Math.abs((10-hits[0].distance)-TOKYO_TRAIN.height) < .04, 'render and physics deck heights differ');
    }
    const fallbackRails = track.getObjectByName('Tokyo fallback centre rails');
    assert.equal(fallbackRails?.visible, true);
    motion.update('tokyo',TOKYO_RAIL.from,'high',0,true,false,true);
    assert.equal(fallbackRails.visible, false, 'detailed deck must not double-draw its existing central rails');
    motion.update('taipei',0,'low',0,true);
    assert.equal(track.visible,false,'other courses never draw Tokyo rails');
  } finally { motion.dispose(); kit.dispose(); }
});

test('longitudinal rail ends stay outside the flight frustum from the whole Tokyo main route', () => {
  const base = (station, overRail = false) => {
    const {point,right,up}=trackFrame('tokyo',station,true);
    const p=new Vector3(point.x,point.y,point.z);
    return overRail ? p.addScaledVector(new Vector3(...right),tokyoRunOnCentre(station))
      .addScaledVector(new Vector3(...up),TOKYO_TRAIN.height) : p;
  };
  // Bound every viewing direction at 32:9, including the widest race rig at
  // top chained-NITRO speed and the far corners with the FOV slider at maximum.
  const chain = NITRO_CHAIN_LIFT.at(-1);
  const baseFov = Math.max(...Object.values(RACE_CAMERA).map(view=>rigFov(view,MAX_SPEED + NITRO_CAP_BONUS)));
  const widest = baseFov + sprintFovOffset({fov:chain,punch:chain},{enabled:true,fov:VFX_RANGES.fov[2]});
  const side = Math.tan(widest * Math.PI / 360);
  const cameraReach = 3000 * Math.hypot(1, side, side * 32 / 9) + 45; // follow/run-on meter margin
  const {root,dispose}=createTokyoRailContinuation();
  try {
    const pos=root.children[0].geometry.getAttribute('position');
    for (const [s,sign] of [[TOKYO_RAIL_LINE.from,-1],[TOKYO_RAIL_LINE.to,1]]) {
      const joint=base(s,true), tangent=joint.clone().sub(base(s-sign*4,true)).setY(0).normalize();
      const vertex=new Vector3(), terminal=new Vector3();
      let furthest=0;
      for(let i=0;i<pos.count;i++){
        const projection=vertex.fromBufferAttribute(pos,i).sub(joint).dot(tangent);
        if(projection>furthest){furthest=projection;terminal.copy(vertex).add(joint);}
      }
      for(let at=0;at<=RACE_TRACKS.tokyo.length;at+=20) {
        const p=base(at);
        assert.ok(Math.hypot(terminal.x-p.x,terminal.z-p.z)>cameraReach,'rail endpoint may enter the panorama at '+at+' m');
      }
    }
  } finally { dispose(); }
});
