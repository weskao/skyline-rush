import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Vector3 } from 'three';
import { makeMonsoonRain } from '../src/courses/monsoon-scene-rain.ts';

const seed = n => ((Math.sin(n * 127.1) * 43758.5453) % 1 + 1) % 1;
const locate = (s, lateral) => new Vector3(s * .731, s * .022 + lateral * .07, -s * 1.24 + lateral);
const from = 6350, to = 6600, tiers = {low:120, medium:210, high:320};
const make = (tier='high') => {
  const group = new Group();
  const tick = makeMonsoonRain(group, from, to, tier, seed, locate);
  const mesh = group.children[0];
  return {tick, mesh, geometry:mesh.geometry, positions:mesh.geometry.getAttribute('position')};
};

test('warm rain writes only animated Y components, without touching a held clock', () => {
  const Typed = globalThis.Float32Array;
  let writes = 0;
  globalThis.Float32Array = class extends Typed {
    constructor(size) {
      super(size);
      return size === 320 * 6 ? new Proxy(this, {
        get(target, key) { return Reflect.get(target, key, target); },
        set(target, key, value) {
          if (typeof key === 'string' && /^\d+$/.test(key)) writes++;
          return Reflect.set(target, key, value, target);
        },
      }) : this;
    }
  };
  let rain;
  try { rain = make(); }
  finally { globalThis.Float32Array = Typed; }
  rain.tick(12, false, 'high');
  assert.equal(writes, 6 * 320);
  writes = 0;
  rain.tick(13, false, 'high');
  assert.equal(writes, 2 * 320);
  writes = 0;
  rain.tick(13, false, 'high');
  rain.tick(15, true, 'high');
  assert.equal(writes, 0);
});

test('Monsoon rain maintains exact endpoint, upload and visibility state across tier and clock transitions', () => {
  for (const [initial, capacity] of Object.entries(tiers)) {
    const {tick, mesh, geometry, positions} = make(initial);
    const oracle = new Float32Array(capacity * 6);
    let lastTime = NaN, uploaded = 0, vertices = Infinity, version = 0, ranges = [];
    const choices = Object.keys(tiers);
    for (let i=0;i<800;i++) {
      const t = (i % 7 < 4 ? Math.floor(i / 7) : i / 21) - 17.31;
      const reduced = i % 11 === 5 || i % 13 === 8;
      const quality = choices[(i % 5 + Math.floor(i / 9)) % 3];
      const count = Math.min(tiers[quality], capacity);
      if (!reduced) {
        vertices = 2 * count;
        const start = t === lastTime ? uploaded : 0;
        if (start < count) {
          for (let j=start;j<count;j++) {
            const p = locate(from + (to-from) * seed(j*7+from), (seed(j*11+to)-.5)*90);
            const h = 7 + ((seed(j+from)*28 - t*14) % 28 + 28) % 28;
            oracle.set([p.x,p.y+h,p.z,p.x-.4,p.y+h-2,p.z-.25],j*6);
          }
          lastTime = t; uploaded = count; version++;
          ranges = [{start:6*start,count:6*(count-start)}];
        }
      }
      tick(t,reduced,quality);
      assert.deepEqual(positions.array,oracle);
      assert.equal(positions.version,version);
      assert.deepEqual(positions.updateRanges,ranges);
      assert.equal(geometry.drawRange.count,vertices);
      assert.equal(mesh.visible,!reduced);
    }
  }
});

