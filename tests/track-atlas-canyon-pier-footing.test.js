import assert from 'node:assert/strict';
import test from 'node:test';
import { BufferGeometry, Mesh, MeshBasicMaterial, DoubleSide, Raycaster, Scene, Vector3 } from 'three';
import { createCanyonBridgeScenery } from '../src/canyon-bridge-scenery.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';

test('every pier of the broken bridge stands on the ravine rock', () => {
  const route = classicRoadRoute('canyon'), scene = new Scene(), scenery = createCanyonBridgeScenery(scene);
  try {
    scenery.update(route, 3800, new Vector3(), 'high');
    const { geometry } = scene.children[0], position = geometry.getAttribute('position'), index = geometry.index.array;
    const { bridgeStructuralVertices: cut, pierBodySpans } = geometry.userData;
    const rock = new Mesh(new BufferGeometry().setAttribute('position', position), new MeshBasicMaterial({ side: DoubleSide }));
    rock.geometry.setIndex([...index].filter((_, i) => index[i - i % 3] >= cut));
    const ray = new Raycaster(), down = new Vector3(0, -1, 0), corner = new Vector3();
    assert.equal(pierBodySpans.length, 4);
    for (const { to, station } of pierBodySpans) {
      // The footing is the box right after its pier body: eight shared corners, the lower four last to reach the rock.
      const corners = Array.from({ length: 8 }, (_, i) => new Vector3().fromBufferAttribute(position, to + i));
      const bottom = Math.min(...corners.map(p => p.y));
      for (const p of corners.filter(p => p.y < bottom + .01)) {
        ray.set(corner.set(p.x, p.y + 60, p.z), down);
        const floor = ray.intersectObject(rock)[0];
        assert.ok(floor && p.y < floor.point.y - .5, `pier ${station} m ends ${(p.y - (floor?.point.y ?? NaN)).toFixed(1)} m over the rock`);
      }
    }
    rock.geometry.dispose(); rock.material.dispose();
  } finally { scenery.dispose(); }
});
