import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Scene } from 'three';
import { ROAD_LIMIT } from '../src/game.js';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { createClashIndex, footprintBoxes, placedSlabs } from '../src/tokyo-clash.ts';
import { streamedPlan, tokyoLayout } from '../src/tokyo-clearance.ts';
import { createTokyoSafetyModels } from '../src/tokyo-road-safety-models.ts';
import { planTokyoRoadSafety, tokyoShortcutMirrors } from '../src/tokyo-road-safety-plan.ts';
import { tokyoShortcutMeshes } from '../src/tokyo-shortcut-road.ts';
import { blocksTokyoShortcut, TOKYO_BRANCH_LIMIT, TOKYO_SHORTCUTS, tokyoShortcutFrame } from '../src/tokyo-shortcuts.ts';
import { TOKYO_INFRA_BOXES, tokyoInfraSlabs, tokyoStreetInfraPlan } from '../src/tokyo-street-infra-plan.ts';
import { profileRoad } from '../src/track-profile-road.ts';
import { createWorldTourScene } from '../src/world-tour-scene.js';
import { detailSetPlan, SCENERY_CHUNK_METRES, tokyoPropSlabs } from '../src/world-tour-scenery.js';

const hasColor = (colors, wanted) => colors.some((value, i) => i % 3 === 0 &&
  value === wanted[0] && colors[i + 1] === wanted[1] && colors[i + 2] === wanted[2]);

test('both shortcuts have continuous white edge paint, while their amber guidance survives', () => {
  const main = profileRoad('tokyo');
  for (const { id, colors, vertices } of tokyoShortcutMeshes()) {
    const branch = TOKYO_SHORTCUTS.find(item => item.id === id);
    const white = new Set();
    for (let i = 0; i < vertices.length; i += 3) {
      if (colors[i] === .72 && colors[i + 1] === .74 && colors[i + 2] === .72) {
        white.add(vertices.slice(i, i + 3).map(value => value.toFixed(4)).join('/'));
      }
    }
    let painted = 0;
    for (let i = 1; i <= 144; i++) {
      const at = branch.from + (branch.to - branch.from) * i / 144;
      const { point, right } = tokyoShortcutFrame(branch, at);
      if (main.offset(point.x, point.z, 31) <= 20) continue;
      for (const lateral of [-4.01, 4.01]) {
        const edge = [point.x + right[0] * lateral, point.y + .068, point.z + right[2] * lateral];
        assert.ok(white.has(edge.map(value => value.toFixed(4)).join('/')), `${id} white edge at ${at} m`);
      }
      painted++;
    }
    assert.ok(painted > 70, `${id} needs white edge paint`);
    assert.ok(hasColor(colors, [.90, .48, .13]), `${id} needs amber guidance`);
  }
});

test('the finite Tokyo scene draws physical guidance in two shared meshes across the route', () => {
  const scene = new Scene(), tour = createWorldTourScene(scene);
  try {
    for (const quality of ['low', 'medium', 'high']) {
      for (const at of [60, 1020, 2190, 3290, 3970, 4780, 5110, 5820, 6550, 7490, 8510, 9990]) {
        tour.update('tokyo', at, quality, RACE_TRACKS.tokyo.sections);
        const root = scene.getObjectByName('Tokyo road safety');
        assert.ok(root?.visible, `${quality} at ${at} m needs physical guidance`);
        assert.equal(root.children.length, 2);
        assert.ok(root.children.every(mesh => mesh.isMesh && mesh.material.vertexColors));
        assert.ok(root.children.every(mesh => mesh.geometry.drawRange.count > 0));
        const triangles = root.children.reduce((n, mesh) => n + mesh.geometry.drawRange.count / 3, 0);
        assert.ok(triangles < 6000, `${quality} at ${at} m added ${triangles} triangles`);
      }
    }
    tour.update('taipei', 1000, 'medium', []);
    assert.equal(scene.getObjectByName('Tokyo road safety').visible, false);
  } finally {
    tour.dispose();
  }
});

test('physical devices stay clear of both driving corridors, rail structure, and existing props', () => {
  const index = createClashIndex(), road = profileRoad('tokyo'), plan = planTokyoRoadSafety();
  const { models, dispose } = createTokyoSafetyModels();
  assert.deepEqual(new Set(plan.map(item => item.kind)), new Set(Object.keys(models)));
  for (const item of tokyoLayout()) index.add(placedSlabs(item, footprintBoxes(item.piece)), item.piece);
  for (const item of tokyoStreetInfraPlan()) index.add(tokyoInfraSlabs(item), item.piece);
  for (let chunk = 0; chunk * SCENERY_CHUNK_METRES <= RACE_TRACKS.tokyo.length + 240; chunk++) {
    for (const item of streamedPlan(chunk)) index.add(tokyoPropSlabs(item), item.kind);
    for (const item of detailSetPlan('tokyo', chunk, 'high', null, true)) {
      for (const spot of [item, { ...item, side: -item.side }]) index.add(tokyoPropSlabs(spot), spot.kind);
    }
  }
  try {
    for (const item of [...plan, ...tokyoShortcutMirrors]) {
      const label = `${item.kind ?? item.piece} at ${item.at} m / x ${item.lateral}`;
      const box = new Box3();
      const bounds = item.kind ? models[item.kind].map(({ geometry, transform }) => {
        geometry.computeBoundingBox();
        return geometry.boundingBox.clone().applyMatrix4(transform);
      }) : TOKYO_INFRA_BOXES[item.piece].map(([x0, y0, z0, x1, y1, z1]) => {
        const part = new Box3(); part.min.set(x0, y0, z0); part.max.set(x1, y1, z1); return part;
      });
      for (const part of bounds) box.union(part);
      const radius = Math.hypot(Math.max(-box.min.x, box.max.x), Math.max(-box.min.z, box.max.z));
      const reach = (item.branch ? TOKYO_BRANCH_LIMIT : ROAD_LIMIT) + .85;
      assert.ok(Math.abs(item.lateral) > reach + radius, label);
      if (!item.branch) assert.equal(blocksTokyoShortcut(...road.point(item.at, item.lateral), radius), false, label);
      if (item.piece === 'curve_mirror') assert.ok(Math.sign(item.lateral) * Math.sin(item.yaw) < 0, label);
      const slabs = placedSlabs(item, [[...box.min.toArray(), ...box.max.toArray()]]);
      const overlap = index.clash(slabs, prop => item.kind === 'mount' && prop === 'guardrail_w');
      assert.equal(overlap, undefined, `${label} touches ${overlap}`);
      index.add(slabs, label);
    }
  } finally {
    dispose();
  }
});
