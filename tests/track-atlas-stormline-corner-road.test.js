import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { createStormlineRaceScene } from '../src/stormline-megacity-race-scene.ts';
import { STORMLINE_COURSE_GRAPH, sampleStormlineRoad, stormlineRoadLength } from '../src/courses/stormline-course-graph.ts';
import { stormlineDeckParapetGeometry } from '../src/courses/stormline-deck-parapet.ts';
import { hasStormlineDeckParapet, stormlineKerbLine, stormlineStreetEdge } from '../src/courses/stormline-kerb.ts';

const route = STORMLINE_COURSE_GRAPH.groundRoute;
// Layers of asphalt are counted on a 0.47 m grid within 12 m of each join. The narrowest street is 25 m wide, so 12 m
// is the widest whole number that stays inside both kerbs all round: "0 open" means no hole and "0 doubled" means no
// second layer to flicker against. A wider circle would count the ground beside the street as open.
const REACH = 12, GRID = .47;

const corner = new Vector3();
const widthOf = id => STORMLINE_COURSE_GRAPH.edges.find(edge => edge.id === id)?.width ?? 0;

test('every street corner is one closed sheet of asphalt, without an open wedge or a second layer', () => {
  const race = createStormlineRaceScene(new Scene());
  const joins = route.slice(1).map(id => ({ id, at: sampleStormlineRoad(id, 0).point, roads: [] }));
  const faults = [];
  try {
    race.group.updateMatrixWorld(true);
    race.group.traverse(mesh => {
      if (!mesh.name.startsWith('stormline:road:') || !route.includes(mesh.name.split(':')[2])) return;
      const { position, normal } = mesh.geometry.attributes, order = mesh.geometry.index;
      for (let i = 0; i < normal.count; i++) {
        const length = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
        assert.ok(Math.abs(length - 1) < 1e-3, `${mesh.name} vertex ${i}: normal ${length}`);
      }
      for (let i = 0; i < order.count; i += 3) {
        const face = [0, 1, 2].map(k => corner.fromBufferAttribute(position, order.getX(i + k)).applyMatrix4(mesh.matrixWorld).toArray());
        for (const { at, roads } of joins) {
          if (face.some(p => Math.hypot(p[0] - at[0], p[2] - at[2]) < 40 && Math.abs(p[1] - at[1]) < 3)) roads.push(face);
        }
      }
    });
  } finally { race.dispose(); }
  for (const { id, at, roads } of joins) {
    let open = 0, doubled = 0, checked = 0;
    for (let dx = -REACH; dx <= REACH; dx += GRID) for (let dz = -REACH; dz <= REACH; dz += GRID) {
      if (Math.hypot(dx, dz) > REACH) continue;
      const x = at[0] + dx, z = at[2] + dz;
      let layers = 0, edge = false;
      for (const [a, b, c] of roads) {
        const area = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
        if (Math.abs(area) < 1e-6) continue;
        const inset = [[a, b], [b, c], [c, a]].map(([p, q]) =>
          ((q[0] - p[0]) * (z - p[2]) - (q[2] - p[2]) * (x - p[0])) * Math.sign(area) / Math.hypot(q[0] - p[0], q[2] - p[2]));
        const least = Math.min(...inset);
        if (Math.abs(least) < .02) edge = true;
        if (least > 0) layers++;
      }
      if (edge) continue;
      checked++;
      if (!layers) open++; else if (layers > 1) doubled++;
    }
    assert.ok(checked > 1500, `${id}: ${checked} points`);
    if (open || doubled) faults.push(`${id}: ${open} open, ${doubled} doubled of ${checked}`);
  }
  assert.deepEqual(faults, []);
});

test('road paint stays on its lane where a street side slides to the shared corner', () => {
  // The hatching, grates and lamp reflections are drawn from each kerb vertex's own station and side.
  const move = new Vector3(), forward = new Vector3(), right = new Vector3(), faults = [];
  for (const [n, id] of route.entries()) {
    const length = stormlineRoadLength(id), width = widthOf(id);
    for (const s of [0, 8, 16, 24, 32, 40, 48].flatMap(d => [d, length - d])) for (const side of [-1, 1]) {
      const { point, station } = stormlineStreetEdge(id, side, s, width, sampleStormlineRoad);
      const on = Math.min(Math.max(station, 0), length), frame = sampleStormlineRoad(id, on);
      right.set(...frame.right); forward.set(...frame.up).cross(right);
      move.copy(point).sub(corner.set(...frame.point));
      const along = Math.abs(move.dot(forward) - (station - on)), across = move.dot(right) * side - width / 2;
      const last = s === 0 || s === length; // only the last row flares, by half the width step to a wider street
      const flare = last ? Math.max(0, widthOf(route[n + (s ? 1 : -1)]) - width) / 2 : 0;
      if (along > (last ? 1 : .01) || Math.abs(across - flare) > (last ? .4 : .01)) faults.push({ id, side, s, along, across });
    }
  }
  assert.deepEqual(faults, []);
});

test('at every join the deck parapet stands right behind its kerb line, and the asphalt reaches both', () => {
  const faults = [], foot = new Vector3();
  for (const id of route) {
    const length = stormlineRoadLength(id), width = widthOf(id);
    const steps = Math.ceil(length / 8), wall = hasStormlineDeckParapet(id)
      && stormlineDeckParapetGeometry(id, 0, length, width, sampleStormlineRoad).getAttribute('position');
    const line = stormlineKerbLine(id, 0, length, steps, width, 0, sampleStormlineRoad).getAttribute('position');
    const bank = wall && wall.count / 2, columns = 9; // the right bank first, nine columns a row, column 0 its foot
    for (const last of [false, true]) for (const side of [1, -1]) {
      const at = `${id} side ${side} ${last ? 'end' : 'start'}`, { right } = sampleStormlineRoad(id, last ? length : 0);
      corner.fromBufferAttribute(line, (side > 0 ? 0 : steps + 1) + (last ? steps : 0));
      const road = stormlineStreetEdge(id, side, last ? length : 0, width, sampleStormlineRoad).point.sub(corner);
      if (road.dot(foot.set(...right)) * side < -.01) faults.push(`${at}: the asphalt stops short of the kerb line`);
      if (!wall) continue;
      foot.fromBufferAttribute(wall, (side > 0 ? 0 : bank) + (last ? bank - columns : 0)).sub(corner);
      const behind = foot.x * right[0] * side + foot.z * right[2] * side, apart = Math.hypot(foot.x, foot.z);
      if (behind < .05 || apart > .1) faults.push(`${at}: the parapet is ${behind.toFixed(2)} m behind the line, ${apart.toFixed(2)} m apart`);
    }
  }
  assert.deepEqual(faults, []);
});

test('two streets with a deck parapet meet in one unbroken wall', () => {
  const faults = [], a = new Vector3(), b = new Vector3(), columns = 9;
  let joins = 0;
  for (const [n, id] of route.entries()) {
    const next = route[n + 1];
    if (!next || !hasStormlineDeckParapet(id) || !hasStormlineDeckParapet(next)) continue;
    const [here, there] = [id, next].map(e => stormlineDeckParapetGeometry(e, 0, stormlineRoadLength(e), widthOf(e), sampleStormlineRoad)
      .getAttribute('position'));
    joins++;
    for (const side of [0, 1]) for (let k = 0; k < columns; k++) {
      a.fromBufferAttribute(here, here.count / 2 * (side + 1) - columns + k);
      const apart = a.distanceTo(b.fromBufferAttribute(there, there.count / 2 * side + k));
      if (apart > .08) faults.push(`${id} to ${next}, ${side ? 'left' : 'right'} column ${k}: ${apart.toFixed(2)} m`);
    }
  }
  assert.equal(joins, 2);
  assert.deepEqual(faults, []);
});
