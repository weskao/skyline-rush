import assert from 'node:assert/strict';
import test from 'node:test';
import { Color, Scene, Vector3 } from 'three';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';
import { sampleSkyfallRoad } from '../src/courses/skyfall-archipelago.ts';
import { roadClearance } from '../src/courses/skyfall-world-roads.ts';

const at = (edge, s, x, y) => {
  const f = sampleSkyfallRoad(edge, s);
  return new Vector3(f.point.x, f.point.y, f.point.z).addScaledVector(new Vector3(...f.right), x).addScaledVector(new Vector3(...f.up), y);
};
const chunk = (world, edge, index) => world.group.children.find(o => o.name === `Skyfall streamed chunk ${edge}:${index}`);

test('the open spans between the forks and the cable bridges carry an outer rail and lamps in the deck-side draw', () => {
  const high = createSkyfallWorld(new Scene(), 'high'), low = createSkyfallWorld(new Scene(), 'low');
  const lens = new Color(0xe8c07a), v = new Vector3();
  try {
    for (const [edge, index, from, to] of [['a-ground', 3, 1260, 1680], ['midway-one', 0, 80, 420], ['midway-one', 3, 1260, 1680]]) {
      for (const world of [high, low]) world.setFocus([{ edgeId: edge, localS: index * 420 + 200 }]);
      const rich = chunk(high, edge, index), plain = chunk(low, edge, index);
      const names = group => group.children.filter(o => !o.isInstancedMesh && !/kit/i.test(o.name)).map(o => o.name);
      assert.deepEqual(names(rich), names(plain), `${edge}:${index} adds no draw`);
      const sides = rich.getObjectByName(`Skyfall ${edge} deck fascia`), bare = plain.getObjectByName(`Skyfall ${edge} deck fascia`);
      const p = sides.geometry.attributes.position, c = sides.geometry.attributes.color, start = bare.geometry.attributes.position.count;
      assert.equal(sides.material.transparent, false);
      assert.equal(bare.geometry.attributes.color, undefined, 'Low keeps the bare deck side');
      assert.ok(p.count > start, `${edge}:${index} has no rail`);
      assert.ok(p.count - start < 3 * 1700, `${(p.count - start) / 3} triangles`);
      // The rail follows the deck to the end of its span, or to the next chunk's first section.
      for (const s of [from, to]) {
        const half = sampleSkyfallRoad(edge, s).width / 2, want = at(edge, s, half + .555, .915);
        want.set(...want.toArray().map(Math.fround));
        assert.ok(Array.from({ length: p.count - start }, (_, i) => v.fromBufferAttribute(p, start + i).equals(want)).some(Boolean), `rail at ${s} m`);
      }
      const road = Array.from({ length: 421 }, (_, i) => sampleSkyfallRoad(edge, index * 420 + i));
      const others = roadClearance().filter(r => r.edgeId !== edge || r.s < index * 420 - 60 || r.s > index * 420 + 480);
      let lenses = 0, left = 0;
      for (let i = start; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        const f = road.reduce((a, b) => Math.hypot(a.point.x - v.x, a.point.z - v.z) < Math.hypot(b.point.x - v.x, b.point.z - v.z) ? a : b);
        const rel = v.clone().sub(new Vector3(f.point.x, f.point.y, f.point.z));
        const out = Math.abs(rel.dot(new Vector3(...f.right))) - f.width / 2, up = rel.dot(new Vector3(...f.up));
        if (up > .3) assert.ok(out > (up > 5 ? -.55 : .4), `${out.toFixed(2)} m from the deck edge at ${up.toFixed(1)} m height`);
        assert.ok(out < 1 && up < 6.3);
        assert.ok(others.every(r => Math.abs(r.y - v.y) > 14 || Math.hypot(r.x - v.x, r.z - v.z) > r.half + 8), 'clear of every other deck');
        if (Math.abs(c.getX(i) - lens.r) + Math.abs(c.getZ(i) - lens.b) > 1e-5) continue;
        lenses++;
        if (rel.dot(new Vector3(...f.right)) < 0) left++;
      }
      assert.ok(lenses / 36 >= 4 && left > 0 && left < lenses, `${lenses / 36} lamps, ${left / 36} on the left`);
    }
  } finally { high.dispose(); low.dispose(); }
});
