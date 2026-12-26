import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Raycaster, Scene, Vector3 } from 'three';
import { createCanyonEscarpment } from '../src/canyon-escarpment.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';

const road = classicRoadRoute('canyon');
/** Longest stretch, in metres, whose view square to the road meets no rock at this height. */
function longestOpening(side, from, to, height, quality = 'high') {
  const scene = new Scene(), cliff = createCanyonEscarpment(scene), ray = new Raycaster();
  let open = 0, worst = 0;
  try {
    for (let s = from; s <= to; s += 5) {
      cliff.update(road, s, quality);
      const mesh = scene.children[0], y = road.elevation(s) + height;
      mesh.updateMatrixWorld(true);
      mesh.computeBoundingSphere(); // The raycaster would keep the sphere of the first station.
      const [ax,az] = road.point(s,side*14), [bx,bz] = road.point(s,side*110);
      const start = new Vector3(ax,y,az).add(mesh.position), end = new Vector3(bx,y,bz).add(mesh.position);
      ray.set(start,end.clone().sub(start).normalize()); ray.far = start.distanceTo(end);
      open = ray.intersectObject(mesh).length ? 0 : open + 5;
      worst = Math.max(worst,open);
    }
  } finally { cliff.dispose(); }
  return worst;
}

test('the landing road runs between one inland rock wall and one low valley terrace', () => {
  for (const quality of ['medium','high']) {
    for (const height of [2,6,12]) assert.equal(longestOpening(-1,4125,5250,height,quality), 0, `inland wall at ${height} m, ${quality}`);
    assert.equal(longestOpening(1,4200,5100,2,quality), 0, `valley terrace, ${quality}`);
    // The valley side stays a terrace: the distant mesas are seen over it.
    assert.ok(longestOpening(1,4275,4950,18,quality) >= 600, `open valley sky, ${quality}`);
  }
});

test('the landing wall reuses the one batch, keeps Low and stays 17 m clear of every road and shortcut metre', () => {
  const scene = new Scene(), cliff = createCanyonEscarpment(scene), matrix = new Matrix4(), v = new Vector3();
  const lanes = Array.from({length:1001},(_,i)=>road.point(3600+i*2));
  try {
    for (const distance of [4100,4500,4900,5300]) {
      cliff.update(road,distance,'high','low');
      const mesh = scene.children[0], low = Array.from(mesh.instanceMatrix.array), first = Math.floor(distance/75)-2;
      cliff.update(road,distance,'high','high');
      assert.equal(scene.children.length,1);
      assert.equal(mesh.count,40);
      assert.equal(mesh.geometry.index.count/3,80);
      const p = mesh.geometry.getAttribute('position');
      for (let slot=0;slot<mesh.count;slot++) {
        const at = (first+Math.floor(slot/2))*75;
        // The hairpin's own right bank starts after 5.025 km and has its own setback test.
        if (at<4125||at>(slot%2 ? 5025 : 5250)) continue;
        mesh.getMatrixAt(slot,matrix);
        for (let i=0;i<p.count;i++) {
          v.fromBufferAttribute(p,i).applyMatrix4(matrix);
          assert.ok(lanes.every(([x,z])=>(x-v.x)**2+(z-v.z)**2>17**2), `rock of ${at} m clears the road`);
        }
      }
      cliff.update(road,distance,'high','low');
      assert.deepEqual(Array.from(mesh.instanceMatrix.array),low,'Low keeps the stock stones');
    }
  } finally { cliff.dispose(); }
});

/** Deepest slit of sky, in degrees, narrower than about 0.8 degrees between two rocks ahead on the left. */
function deepestSlit(cliff, scene, station) {
  const BINS = 20, WIDTH = 1100, LEFT = 55, sky = new Float32Array(WIDTH).fill(-90), deg = 180/Math.PI;
  cliff.update(road,station,'high');
  const mesh = scene.children[0], p = mesh.geometry.getAttribute('position'), ix = mesh.geometry.index.array, matrix = new Matrix4();
  const [cx,cz] = road.point(station-9), eye = new Vector3(cx,road.elevation(station-9)+4.2,cz).add(mesh.position), yaw = road.heading(station-9);
  const v = Array.from({length:p.count},()=>new Vector3()), at = new Vector3();
  for (let slot=0;slot<mesh.count;slot+=2) {
    mesh.getMatrixAt(slot,matrix);
    v.forEach((q,i)=>q.fromBufferAttribute(p,i).applyMatrix4(matrix).add(mesh.position).sub(eye));
    for (let t=0;t<ix.length;t++) {
      const a = v[ix[t]], b = v[ix[t%3===2 ? t-2 : t+1]];
      let last = -1, low = 0;
      for (let k=0;k<=40;k++) {
        at.lerpVectors(a,b,k/40);
        const ahead = at.x*Math.sin(yaw)-at.z*Math.cos(yaw), right = at.x*Math.cos(yaw)+at.z*Math.sin(yaw);
        if (ahead<2) { last = -1; continue; }
        const bin = Math.floor((Math.atan2(right,ahead)*deg+LEFT)*BINS), rise = Math.atan2(at.y,Math.hypot(at.x,at.z))*deg;
        if (last>=0) for (let j=Math.max(0,Math.min(bin,last));j<=Math.min(WIDTH-1,Math.max(bin,last));j++) sky[j] = Math.max(sky[j],Math.min(rise,low));
        last = bin; low = rise;
      }
    }
  }
  let deepest = 0;
  for (let i=140;i<WIDTH-40;i++) deepest = Math.max(deepest,Math.min(Math.max(...sky.subarray(i-16,i)),Math.max(...sky.subarray(i+1,i+17)))-sky[i]);
  return deepest;
}

test('no thin slit of sky opens between two stones of the inland wall', () => {
  const scene = new Scene(), cliff = createCanyonEscarpment(scene);
  try {
    for (let s=4200;s<=5050;s+=25) {
      const slit = deepestSlit(cliff,scene,s);
      assert.ok(slit<1, `a ${slit.toFixed(1)} degree slit from ${s} m`);
    }
  } finally { cliff.dispose(); }
});
