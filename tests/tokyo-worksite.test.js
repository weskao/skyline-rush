import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Object3D, Vector3 } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { TOKYO_MODEL } from '../src/model-manifest-tokyo.ts';
import { tokyoPlacements } from '../src/tokyo-layout.ts';
import { createTokyoPlacer } from '../src/tokyo-placement.ts';
import { TOKYO_WORKSITE, tokyoWorksiteGrade, tokyoWorksiteGround, tokyoWorksiteSection } from '../src/tokyo-worksite.ts';
import { trackFrame } from '../src/track-paths.ts';

const source = async () => (await parseGlb(readFileSync(new URL(`../public/${TOKYO_MODEL.url}`, import.meta.url)))).scene;
const { from, to, ramp: [rise, fall], courses: [first, second] } = TOKYO_WORKSITE;

test('the S/U worksite platform holds one level while the main road descends round the return', () => {
  const levels = [];
  for (let at = from + rise; at <= to - fall; at += 5) levels.push(trackFrame('tokyo', at, true).point.y + tokyoWorksiteGrade(at));
  assert.ok(Math.max(...levels) - Math.min(...levels) < .01, `platform drifts ${Math.min(...levels)}..${Math.max(...levels)} m`);
  assert.ok(tokyoWorksiteGrade(to - fall) - tokyoWorksiteGrade(from + rise) > 7, 'the retaining height grows with the descent');
  for (const at of [from - 10, from, to, to + 10]) assert.equal(tokyoWorksiteGrade(at), -.12, `street level at ${at}`);
});

test('the pitched drain and both retaining courses close up to the platform without a gap', () => {
  for (let at = from; at <= to; at += 10) {
    const section = tokyoWorksiteSection(at);
    const [drain] = section;
    assert.ok(drain[3] < drain[2], `the drain at ${at} falls away from the kerb`);
    for (let band = 1; band < section.length; band++) {
      assert.equal(section[band][0], section[band - 1][1], `lateral seam at ${at}`);
      assert.equal(section[band][2], section[band - 1][3], `height seam at ${at}`);
    }
    const grade = tokyoWorksiteGrade(at), low = section[1][3], high = section[3][3];
    assert.ok(low <= Math.min(grade, first) + 1e-9 && high <= Math.min(grade, second) + 1e-9 && low <= high);
    assert.equal(section.at(-1)[3], grade);
  }
});

test('site offices, lamp masts and cones sit flat on the platform clear of the service halls, in High only', async () => {
  const kit = await source();
  const size = name => {
    const bounds = new Box3().setFromObject(kit.getObjectByName(name));
    return { bounds, x: Math.max(-bounds.min.x, bounds.max.x), z: Math.max(-bounds.min.z, bounds.max.z) };
  };
  const props = size('work_site_props'), hall = size('service_hall');
  // The footprint: every vertex the kit sets on the ground (cones, mast base, office skids, tarp stack).
  const footprint = [];
  kit.getObjectByName('work_site_props').traverse(mesh => {
    if (!mesh.isMesh) return;
    const position = mesh.geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const vertex = new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      if (vertex.y < props.bounds.min.y + .05) footprint.push(vertex);
    }
  });
  assert.ok(footprint.length > 20);
  const rows = tokyoPlacements();
  const gear = rows.filter(item => item.piece === 'work_site_props');
  const halls = rows.filter(item => item.piece === 'service_hall');
  assert.ok(gear.length >= 5 && halls.length >= 5);
  const world = item => {
    const { point, right, forward } = trackFrame('tokyo', item.at, true);
    return { x: point.x + right[0] * item.lateral, z: point.z + right[2] * item.lateral, right, forward };
  };
  const place = createTokyoPlacer(), pose = new Object3D(), offset = new Vector3();
  for (const item of gear) {
    assert.equal(item.highOnly, true);
    assert.ok(item.at > from + rise && item.at < to, `${item.at} stands on the full-height platform`);
    // Placed as the game places it, every ground vertex sits within 10 cm of the graded site: nothing floats or sinks.
    place(pose, item);
    const { point, right, up } = trackFrame('tokyo', item.at, true);
    for (const vertex of footprint) {
      offset.copy(vertex).applyMatrix4(pose.matrix).sub(point);
      const lateral = offset.dot(new Vector3(...right)), height = offset.dot(new Vector3(...up));
      assert.ok(Math.abs(tokyoWorksiteGround(item.at, lateral) - height) < .1, `ground at ${item.at}/${lateral.toFixed(2)}`);
    }
    const a = world(item), radius = Math.hypot(props.x, props.z) * Math.max(...item.scale);
    for (const block of halls) {
      const b = world(block), dx = a.x - b.x, dz = a.z - b.z;
      // Halls turn a quarter: their local x runs along the road, their local z across it.
      const along = Math.abs(dx * b.forward[0] + dz * b.forward[2]) - hall.x * block.scale[0];
      const across = Math.abs(dx * b.right[0] + dz * b.right[2]) - hall.z * block.scale[2];
      const gap = Math.hypot(Math.max(0, along), Math.max(0, across));
      assert.ok(gap > radius, `site gear at ${item.at} is ${gap.toFixed(1)} m from the hall at ${block.at}`);
    }
  }
});
