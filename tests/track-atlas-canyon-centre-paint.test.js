import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { BoxGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { createClassicRoadRender } from '../src/classic-road-render.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { putInstance, roadRibbon } from '../src/geometry.ts';
import { RACE_TRACKS } from '../src/race-tracks.ts';

const SEGMENTS = 120, CAPACITY = SEGMENTS * 3, route = classicRoadRoute('canyon');
function makeRoad() {
  const pool = () => new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), CAPACITY);
  const meshes = { road: new Mesh(roadRibbon(SEGMENTS), new MeshBasicMaterial()), laneLines: pool(), curbs: pool(), edgeLines: pool(),
    railLights: pool(), tunnelRoofs: pool(), tunnelWalls: pool(), shortcutDeck: pool(), surfaceMarks: pool() };
  const renderer = createClassicRoadRender(meshes, SEGMENTS, putInstance, 2);
  const update = (id, distance, { atlas = true, high = true } = {}) => renderer.update(id, classicRoadRoute(id), distance,
    RACE_TRACKS[id].sections, !high, true, atlas, id === 'aurora' && atlas, 0, high);
  return { meshes, update };
}
/** Painted pieces of one line, in world metres along the road's ground plane. */
function pieces({ meshes, update }, distance, line) {
  update('canyon', distance);
  const mesh = meshes.laneLines, m = new Matrix4(), out = [], [ox, oz] = route.point(Math.floor(distance / 12) * 12);
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m);
    if (m.elements[13] < -500) continue;
    const a = new Vector3(0, 0, .5).applyMatrix4(m), b = new Vector3(0, 0, -.5).applyMatrix4(m);
    const x = m.elements[12] + ox, z = m.elements[14] + oz, length = a.distanceTo(b);
    // Which line: the sign of the offset from the nearest centre point.
    let best = Infinity, station = 0;
    for (let s = distance - 70; s < distance + 1500; s += 1.5) {
      const p = route.point(s), d = (p[0] - x) ** 2 + (p[1] - z) ** 2;
      if (d < best) { best = d; station = s; }
    }
    const h = route.heading(station), [cx, cz] = route.point(station);
    if (Math.sign((x - cx) * Math.cos(h) + (z - cz) * Math.sin(h)) !== line) continue;
    out.push({ station, length, y: m.elements[13], ax: a.x + ox, az: a.z + oz, bx: b.x + ox, bz: b.z + oz, yaw: Math.atan2(b.x - a.x, a.z - b.z) });
  }
  return out.sort((a, b) => a.station - b.station);
}

test('the Canyon double line bends in small steps beside the car, without gaps', () => {
  const road = makeRoad();
  for (const distance of [2400, 4098, 4120, 6200]) for (const line of [-1, 1]) {
    const near = pieces(road, distance, line).filter(p => p.station > distance - 18 && p.station < distance + 110);
    assert.ok(near.length > 9, `${distance} m`);
    for (let i = 1; i < near.length; i++) {
      const a = near[i - 1], b = near[i];
      assert.ok(Math.abs(b.yaw - a.yaw) * 180 / Math.PI < .9, `a ${((b.yaw - a.yaw) * 57.3).toFixed(2)} degree bend at ${b.station} m`);
      const overlap = (a.bx - b.ax) * Math.sin(b.yaw) - (a.bz - b.az) * Math.cos(b.yaw);
      assert.ok(overlap > .02 && overlap < .2, `pieces meet at ${b.station} m (${overlap.toFixed(3)})`);
      assert.ok(Math.hypot(a.bx - b.ax, a.bz - b.az) < .2);
    }
  }
});

test('a row keeps its place while the car drives up to it and it splits into small pieces', () => {
  const road = makeRoad();
  // Sideways distance from the painted line to its true station, seen from every sector that draws it.
  const off = (distance, station) => {
    const p = route.point(station, .24);
    return Math.min(...pieces(road, distance, 1).filter(q => Math.abs(q.station - station) < 9).map(q => {
      const dx = q.bx - q.ax, dz = q.bz - q.az, t = Math.max(0, Math.min(1, ((p[0] - q.ax) * dx + (p[1] - q.az) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(p[0] - q.ax - t * dx, p[1] - q.az - t * dz);
    }));
  };
  // 12 m, 6 m and 3 m pieces: the line moves by less than its own 19 cm width, and only far away.
  for (const [ahead, limit] of [[480, .075], [250, .02], [100, .006], [20, .006]])
    for (const station of [4104, 4107, 4110]) {
      const gap = off(station - ahead, station);
      assert.ok(gap < limit, `${station} m from ${ahead} m away is ${gap.toFixed(3)} m off`);
    }
});

test('the split stays inside the allocated paint at every station of the race', () => {
  const { meshes, update } = makeRoad();
  let most = 0;
  for (let s = 0; s <= 10000; s += 60) { update('canyon', s); most = Math.max(most, meshes.laneLines.count); }
  assert.ok(most <= CAPACITY && most > SEGMENTS * 2, `${most} of ${CAPACITY}`);
  update('canyon', 4120);
  const version = meshes.laneLines.instanceMatrix.version;
  update('canyon', 4121);
  assert.equal(meshes.laneLines.instanceMatrix.version, version, 'no rewrite inside one sector');
});

/** Recorded before the split: rounded matrices of every lane line at three stations. */
const UNCHANGED = { coast: '29e312fa3c30fb38', neon: 'd0377502d64e5169', aurora: '071b893ac4de2c1d',
  'canyon low': 'fd4f9b2ff71101d0', 'canyon endless': '2a7f5c393cfc59c7' };
test('other tracks, Low and endless keep their lane paint', () => {
  const road = makeRoad(), m = new Matrix4(), seen = {};
  const cases = ['coast', 'neon', 'aurora'].map(id => [id, id, {}]);
  for (const [name, id, options] of [...cases, ['canyon low', 'canyon', { high: false }], ['canyon endless', 'canyon', { atlas: false }]]) {
    const hash = createHash('sha256');
    for (const s of [675, 4120, 6200]) {
      road.update('canyon', s); // The split look first, so a switch leaves nothing behind.
      road.update(id, s, options);
      hash.update(`${road.meshes.laneLines.count}|`);
      for (let i = 0; i < road.meshes.laneLines.count; i++) {
        road.meshes.laneLines.getMatrixAt(i, m);
        hash.update(m.elements.map(v => Math.round(v * 1000) + 0).join() + ';');
      }
    }
    seen[name] = hash.digest('hex').slice(0, 16);
  }
  assert.deepEqual(seen, UNCHANGED);
});
