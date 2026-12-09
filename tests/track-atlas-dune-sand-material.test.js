import assert from 'node:assert/strict';
import test from 'node:test';
import { createDuneTerrain } from '../src/courses/dune-tempest-terrain.ts';
import { routeLength, sampleRoute } from '../src/course-route-frame.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../src/courses/dune-tempest-runtime-adapter.ts';

test('Dune crest has light windblown sand and darker slip faces in the existing ground material', () => {
  const terrain = createDuneTerrain();
  try {
    const meshes = terrain.group.children;
    const tiles = new Map(meshes.map(mesh => [`${mesh.position.x},${mesh.position.z}`, mesh]));
    const material = meshes[0].material;
    assert.ok(material.vertexColors);
    assert.ok(meshes.every(mesh => mesh.material === material));
    assert.equal(material.map, null);

    const edge = 'canyon-switchbacks';
    const halfWidth = graph.edges.find(e => e.id === edge).width / 2;
    const sandAt = (frame, lateral) => {
      const x = Math.round((frame.point[0] + lateral * frame.right[0]) / 8) * 8;
      const z = Math.round((frame.point[2] + lateral * frame.right[2]) / 8) * 8;
      const tileX = Math.floor(x / 192) * 192;
      const tileZ = Math.floor(z / 192) * 192;
      const index = (z - tileZ) / 8 * 25 + (x - tileX) / 8;
      const color = tiles.get(`${tileX + 96},${tileZ + 96}`).geometry.attributes.color;
      return [color.getX(index), color.getY(index), color.getZ(index)];
    };

    let leeGold = 0, copper = 0;
    for (let s = 260; s < routeLength(graph, edge) - 160; s += 40) {
      const frame = sampleRoute(graph, edge, s);
      assert.deepEqual(sandAt(frame, 0), [1, 1, 1], 'racing corridor stays neutral');
      for (const side of [-1, 1]) {
        assert.deepEqual(sandAt(frame, side * (halfWidth + 6)), [1, 1, 1], 'road shoulder stays neutral');
        for (const outside of [75, 90, 104]) {
          const [r, g, b] = sandAt(frame, side * (halfWidth + outside));
          if (r > 1.035 && g > 1.035 && b > 1.05) leeGold++;
          if (r < .87 && g < r - .05 && b < g - .05) copper++;
        }
      }
    }
    assert.ok(leeGold > 25 && copper > 25, `expected both light crests and reddish slip faces; found ${leeGold} and ${copper}`);
  } finally {
    terrain.dispose();
  }
});
