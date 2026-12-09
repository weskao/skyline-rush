import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Vector3 } from 'three';
import { createClashIndex, footprintBoxes, placedSlabs } from '../src/tokyo-clash.ts';
import { tokyoLayout } from '../src/tokyo-clearance.ts';
import { tokyoRoadMarkingPlan } from '../src/tokyo-road-marking-plan.ts';
import { createTokyoRoadMarkingMaterial, tokyoRoadMarkingMesh } from '../src/tokyo-road-markings.ts';
import { planTokyoRoadSafety } from '../src/tokyo-road-safety-plan.ts';
import { TOKYO_ROAD_SIGNS } from '../src/tokyo-road-sign-plan.ts';
import { tokyoShortcutMeshes } from '../src/tokyo-shortcut-road.ts';
import { TOKYO_BRANCH_LIMIT, TOKYO_SHORTCUTS, tokyoShortcutFrame } from '../src/tokyo-shortcuts.ts';
import { tokyoInfraSlabs, tokyoStreetInfraPlan } from '../src/tokyo-street-infra-plan.ts';
import { profileRoad } from '../src/track-profile-road.ts';

const [, branch] = TOKYO_SHORTCUTS;
const road = profileRoad('tokyo');
const deck = Array.from({ length: 871 }, (_, i) => tokyoShortcutFrame(branch, branch.from + i).point);
const deckDistance = (at, lateral) => {
  const [x, z] = road.point(at, lateral);
  return Math.min(...deck.map(p => Math.hypot(x - p.x, z - p.z)));
};

test('B has a roadside direction board ahead of the in-lane fork arrows', () => {
  const { vertices } = tokyoShortcutMeshes().find(mesh => mesh.id === 'B');
  const index = createClashIndex();
  for (const item of tokyoLayout()) index.add(placedSlabs(item, footprintBoxes(item.piece)), item.piece);
  for (const item of tokyoStreetInfraPlan()) index.add(tokyoInfraSlabs(item), item.piece);
  let board;
  for (let at = branch.from - 150; at <= branch.from - 82; at++) {
    const [x, z] = road.point(at, -16), heading = road.heading(at), y = road.elevation(at);
    const plate = new Box3();
    for (let i = 0; i < vertices.length; i += 3) {
      const across = (vertices[i] - x) * Math.cos(heading) + (vertices[i + 2] - z) * Math.sin(heading);
      const along = (vertices[i] - x) * Math.sin(heading) - (vertices[i + 2] - z) * Math.cos(heading);
      const height = vertices[i + 1] - y;
      if (height > 2.8 && height < 6 && Math.abs(along) < .65 && Math.abs(across) < 2.5) {
        plate.expandByPoint(new Vector3(across, height, -along));
      }
    }
    if (plate.max.x - plate.min.x >= 3.5 && plate.max.y - plate.min.y >= 2) {
      board = { at, plate };
      break;
    }
  }
  assert.ok(board, 'a readable schematic panel should precede both fork stencils');
  const { at, plate } = board;
  assert.ok(-16 + plate.max.x < -12, 'the complete panel stays outside the main asphalt');
  assert.equal(index.clash(placedSlabs({ at, lateral: -16 }, [[...plate.min.toArray(), ...plate.max.toArray()]])), undefined);
  assert.ok(tokyoRoadMarkingPlan(branch.from - 80, branch.from)
    .some(mark => mark.cell === 'straight' && mark.lateral - mark.width / 2 > -3.8),
  'through-lane arrow remains outside the shortcut entry lane');
});

test('B channelization sits on the paved shoulder between the roads at each end', () => {
  for (const [from, to] of [[7280, 7310], [7870, 7905]]) {
    const hatch = tokyoRoadMarkingPlan(from, to).find(mark => mark.cell === 'hatch');
    assert.ok(hatch, `no shoulder channelization between ${from} and ${to}`);
    assert.equal(hatch.area, 'shoulder');
    const left = hatch.lateral - hatch.width / 2, right = hatch.lateral + hatch.width / 2;
    assert.ok(left >= -15.05 && right <= -12.05, 'the full stencil stays on shoulder paving');
    for (let at = hatch.at - hatch.length / 2; at <= hatch.at + hatch.length / 2; at++) {
      assert.ok(deckDistance(at, left) > 5.52 && deckDistance(at, right) > 5.52, `deck encroaches at ${at}`);
    }
  }
});

for (const shortcut of TOKYO_SHORTCUTS) {
  test(`${shortcut.id} gives through guidance before the ramp narrows and warns main-road traffic`, t => {
    const markings = tokyoRoadMarkingPlan(shortcut.to - 180, shortcut.to);
    const straight = markings.find(mark => mark.area === 'shortcut' && mark.cell === 'straight');
    const arrows = markings.filter(mark => mark.cell === 'merge');
    assert.equal(arrows.length, 2, 'both branch lanes rejoin rightward at the open taper');
    assert.deepEqual(arrows.map(mark => mark.at), [arrows[0].at, arrows[0].at]);
    const [arrow] = arrows;
    assert.ok(straight && arrow.at - straight.at >= 30, 'drivers stay in lane until the taper');
    assert.equal(arrow.area, 'shortcut');
    assert.ok(arrow.at <= shortcut.to - 25);
    const { point, right } = tokyoShortcutFrame(shortcut, arrow.at);
    assert.ok(road.offset(point.x, point.z, 31) < 14, 'the ramp has reached the main pavement edge');
    assert.ok(road.offset(point.x + right[0] * 4, point.z + right[2] * 4, 31) <
      road.offset(point.x, point.z, 31), 'the ramp joins from the left');
    assert.ok(Math.abs(arrow.lateral) + (Math.abs(Math.cos(arrow.yaw) * arrow.width) +
      Math.abs(Math.sin(arrow.yaw) * arrow.length)) / 2 < TOKYO_BRANCH_LIMIT);
    // The atlas tip is (98,14); its head-base midpoint is (83.5,46.5).
    const tipAngle = Math.atan2(14.5 * arrow.width, 32.5 * arrow.length) - arrow.yaw;
    assert.ok(tipAngle > .09 && tipAngle < .30, 'the arrow points forward and right toward the main road');
    assert.ok(TOKYO_ROAD_SIGNS.some(sign => sign.face === 'merge' && !sign.branch &&
      sign.lateral < -15 && sign.at > shortcut.to - 250 && sign.at < straight.at));

    const material = createTokyoRoadMarkingMaterial();
    const { geometry } = tokyoRoadMarkingMesh(material, arrow.at, arrow.at + 1);
    t.after(() => { geometry.dispose(); material.dispose(); });
    const position = geometry.getAttribute('position');
    assert.ok(new Vector3().fromBufferAttribute(position, 0).distanceTo(point) < 4, 'stencil is drawn on this ramp');

    const { vertices, colors } = tokyoShortcutMeshes().find(mesh => mesh.id === shortcut.id);
    // Preserve the normal centre-dash cadence, including segments beside the
    // arrows. A stencil in the left lane must not erase the centre line.
    const station = i => shortcut.from + (shortcut.to - shortcut.from) * i / 144;
    for (let i = 1; i <= 144; i++) {
      if (i % 4 >= 2) continue;
      const frame = tokyoShortcutFrame(shortcut, station(i - 1));
      const x = frame.point.x - frame.right[0] * .085;
      const z = frame.point.z - frame.right[2] * .085;
      assert.ok(vertices.some((value, j) => j % 12 === 0 && colors[j] === .19 &&
        Math.hypot(value - x, vertices[j + 2] - z) < .001 &&
        Math.abs(vertices[j + 1] - frame.point.y - .064) < .001),
      `centre dash ${i} must remain painted on ${shortcut.id}`);
    }
  });
}

test('B roadside markers reinforce the paved taper and stay out of the deck', () => {
  const safety = planTokyoRoadSafety();
  for (const [from, to, kind] of [[7297, 7312, 'separator'], [7878, 7900, 'passive-stud']]) {
    const cues = safety.filter(item => item.at >= from && item.at < to && item.lateral < 0 && item.kind === kind);
    assert.ok(cues.length >= 2, `missing ${kind} on the ${from} m taper`);
    for (const { at, lateral } of cues) {
      assert.ok(lateral >= -14.8 && lateral < -12);
      assert.ok(deckDistance(at, lateral) > 6.1);
    }
  }
});
