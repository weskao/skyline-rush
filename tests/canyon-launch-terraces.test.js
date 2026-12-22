import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Quaternion, Scene, Vector3 } from 'three';
import { canyonCliffAt, createCanyonEscarpment } from '../src/canyon-escarpment.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { canyonLandingWall, canyonLaunchTerrace } from '../src/canyon-launch-terraces.ts';

test('the broken-bridge shelves widen existing stone in place, tapering at both ends', () => {
  for (const side of [-1, 1]) {
    for (const bay of [46, 55, 60]) {
      const stock = canyonCliffAt(bay, side);
      assert.strictEqual(canyonLaunchTerrace(stock, true), stock);
    }
    const stock = canyonCliffAt(49, side), full = canyonLaunchTerrace(stock, true);
    const outer = canyonCliffAt(47, side), shoulder = canyonLaunchTerrace(outer, true);
    assert.strictEqual(canyonLaunchTerrace(stock, false), stock);
    assert.equal(full.lane, stock.lane);
    assert.equal(full.height, stock.height);
    assert.equal(full.yaw, stock.yaw);
    assert.equal(full.base, stock.base - 8);
    assert.equal(shoulder.base, outer.base - 4);
    assert.ok(full.length / stock.length > 2.6);
    assert.ok(shoulder.length / outer.length > 1.8 && shoulder.length / outer.length < 1.9);
  }
});

test('the same cached batch restores Low at the same station, without touching the flight corridor', () => {
  const scene = new Scene(), road = classicRoadRoute('canyon'), cliff = createCanyonEscarpment(scene);
  const matrix = new Matrix4(), v = new Vector3(), distance = 3655;
  const stock = () => {
    cliff.update(road, distance, 'high', 'low');
    return Array.from(scene.children[0].instanceMatrix.array);
  };
  try {
    const before = stock(), mesh = scene.children[0], g = mesh.geometry, material = mesh.material;
    cliff.update(road, distance, 'high', 'medium');
    const updated = mesh.instanceMatrix.array;
    assert.notDeepEqual(Array.from(updated.slice(16*8, 16*24)), before.slice(16*8, 16*24));
    assert.equal(mesh.count, 40);
    assert.equal(scene.children.length, 1);
    assert.strictEqual(mesh.material, material);
    assert.strictEqual(mesh.geometry, g);
    assert.equal(g.index.count / 3, 80);
    const firstBay = Math.floor(distance/75)-2;
    for (let slot = 0; slot < mesh.count; slot++) {
      const at = (firstBay + Math.floor(slot/2)) * 75, sign = slot%2 ? 1 : -1;
      if (at < 3525) {
        assert.deepEqual(Array.from(updated.slice(slot*16, (slot+1)*16)), before.slice(slot*16, (slot+1)*16));
        continue;
      }
      if (at > 4050) {
        // Only the joined landing wall may place these stones; the shelves add nothing. Their turn is the Low one.
        const rock = canyonLandingWall(canyonCliffAt(at/75, sign), sign, true), [rx,rz] = road.point(at, rock.lane);
        const seat = new Vector3(), size = new Vector3(), turn = new Quaternion(), lowTurn = new Quaternion();
        matrix.fromArray(before, slot*16).decompose(new Vector3(), lowTurn, new Vector3());
        mesh.getMatrixAt(slot, matrix); matrix.decompose(seat, turn, size);
        assert.ok(turn.angleTo(lowTurn) < 1e-3, `stone of ${at} m keeps its turn`);
        const want = [rx, road.elevation(at)+rock.base, rz, rock.width, rock.height, rock.length];
        [...seat, ...size].forEach((value,i) => assert.ok(Math.abs(value-want[i]) < .01, `stone of ${at} m, component ${i}`));
        continue;
      }
      const [x,z] = road.point(at), [dx,dz] = road.point(at,sign);
      mesh.getMatrixAt(slot, matrix);
      const position = g.getAttribute('position');
      for(let i=0;i<position.count;i++) {
        v.fromBufferAttribute(position,i).applyMatrix4(matrix);
        assert.ok((v.x-x)*(dx-x)+(v.z-z)*(dz-z)>55, 'retain a 55m gap from the centerline');
      }
    }
    const previous = mesh.instanceMatrix.version;
    cliff.update(road, distance + 1, 'high', 'medium');
    assert.equal(mesh.instanceMatrix.version, previous, 'no upload while staying in the same bay');
    assert.deepEqual(stock(), before);
  } finally { cliff.dispose(); }
});
