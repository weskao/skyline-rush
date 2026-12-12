import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial, Raycaster, Scene, Vector3 } from 'three';
import { routeLength, sampleRoute } from '../src/course-route-frame.ts';
import { FROSTBITE_CANYON_GRAPH as graph } from '../src/courses/frostbite-canyon.ts';
import { createFrostbiteRaceScene } from '../src/frostbite-race-scene.ts';
import { frostbiteWaterfallStrata } from '../src/courses/frostbite-waterfall.ts';

test('waterfall straight has right-side slate cut into the existing terrain without changing the Low draw', () => {
  const race = createFrostbiteRaceScene(new Scene());
  try {
    const tiles = [];
    race.group.traverse(node => { if (node.geometry?.userData?.waterfallSlateIndex !== undefined) tiles.push(node); });
    assert.equal(tiles.length, 1, 'the opposite cliff must use the existing opaque terrain draw');
    const [mesh] = tiles, g = mesh.geometry, p = g.attributes.position;
    const { waterfallSlateIndex: baseCount, waterfallSlateVertex: first } = g.userData;
    const probes = graph.edges.flatMap(({ id }) => {
      const length = routeLength(graph, id), n = Math.ceil(length / 5);
      return Array.from({ length: n + 1 }, (_, i) => sampleRoute(graph, id, length * i / n).point);
    });
    assert.ok(p.count - first >= 48 && (g.index.count - baseCount) / 3 <= 176);
    race.update(3530, 'low');
    assert.equal(g.drawRange.count, baseCount);
    race.group.position.set(0, 0, 0);
    race.group.updateMatrixWorld(true);
    const down = new Vector3(0, -1, 0);
    let underground = 0, above = 0;
    for (let i = first; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      assert.ok(x >= 480 && x < 950 && z >= -1920 && z < -1440, 'off-road south-east bank only');
      assert.ok(probes.every(([px,,pz]) => Math.hypot(x - px, z - pz) >= 33), 'stay clear of every ground and elevated branch');
      const surface = new Raycaster(new Vector3(x, y + 100, z), down).intersectObject(mesh)[0];
      assert.ok(surface, 'geometry must overlie the existing terrain tile');
      if (surface.point.y - y > .5) underground++;
      if (y - surface.point.y > 3) above++;
    }
    assert.ok(underground >= 18 && above >= 24, 'the rock ties into the slope and has enough visible relief');
    for (const quality of ['medium', 'high']) {
      race.update(3530, quality);
      assert.equal(g.drawRange.count, g.index.count);
    }
  } finally {
    race.dispose();
  }
});

test('irregular bedrock joints only shade the raised bank UV band, never the existing ice', () => {
  const base = new MeshStandardMaterial();
  const original = frostbiteWaterfallStrata(base);
  const material = frostbiteWaterfallStrata(base, true);
  try {
    const shader = { vertexShader: '#include <begin_vertex>', fragmentShader: '#include <color_fragment>' };
    const stock = { ...shader };
    original.onBeforeCompile(stock, undefined);
    assert.doesNotMatch(stock.fragmentShader, /float slate/);
    assert.notEqual(original.customProgramCacheKey(), material.customProgramCacheKey());
    material.onBeforeCompile(shader, undefined);
    assert.match(shader.fragmentShader, /slate = clamp\(atlasCurtainUV.y - 2.0/);
    assert.match(shader.fragmentShader, /if \(slate > 0.0\) \{/);
    assert.match(shader.fragmentShader, /fwidth\(bedding\)/);
    assert.match(shader.fragmentShader, /if \(exposedCurtain > 0.0\) \{/);
  } finally {
    original.dispose();
    base.dispose();
    material.dispose();
  }
});
