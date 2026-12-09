import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Matrix4, Raycaster, Vector3 } from 'three';
import { glbJson, parseGlb } from '../scripts/assets/check-glb.mjs';
import { TOKYO_YATAI_MODEL } from '../src/tokyo-yatai-manifest.ts';
import { tokyoVendorKit } from '../src/tokyo-yatai-procedural.ts';
import { createTokyoYataiSteam } from '../src/tokyo-yatai-steam.ts';

const shipped = new URL(`../public/${TOKYO_YATAI_MODEL.url}`, import.meta.url);
const buffer = readFileSync(process.env.TOKYO_YATAI_FIDELITY_GLB || shipped);
const { scene } = await parseGlb(buffer);
scene.updateMatrixWorld(true);

function firstHit(object, start, direction) {
  return new Raycaster(new Vector3(...start), new Vector3(...direction)).intersectObject(object)[0];
}

for (const [kind, center, radius, axleEnd] of [
  ['ramen', -.35, .355, .66],
  ['oden', .18, .36, .49],
]) {
  const node = scene.getObjectByName(`yatai_${kind}`);
  test(`${kind} stands on two open-spoked wheels joined by an axle`, () => {
    for (const side of [-1, 1]) {
      const direction = [0, 0, -side];
      const at = (x, y) => firstHit(node, [center + x, y, side * (axleEnd + .08)], direction);
      const tread = at(0, .022);
      assert.ok(tread && side * tread.point.z > axleEnd - .09, `${kind}: missing ${side} ground-level wheel rim`);
      const hub = at(0, radius);
      assert.ok(hub && side * hub.point.z > axleEnd - .09, `${kind}: missing ${side} hub`);
      const spoke = at(radius * .63, radius);
      assert.ok(spoke && side * spoke.point.z > axleEnd - .09, `${kind}: missing ${side} radial spoke`);
      const gap = at(radius * .55, radius * .77);
      assert.ok(!gap || side * gap.point.z < axleEnd - .09, `${kind}: wheel filled between the spokes`);
    }
    const axle = firstHit(node, [center, -.08, 0], [0, 1, 0]);
    assert.ok(axle && Math.abs(axle.point.y - radius) < .055, `${kind}: missing through-axle under the deck`);
  });
}

test('oden has a see-through display and a physically divided warmer below it', () => {
  const oden = scene.getObjectByName('yatai_oden');
  const pane = firstHit(oden, [0, 1.02, 1.0], [0, 0, -1]);
  assert.ok(pane?.object.material.transparent, 'the customer-side display is missing transparent glazing');
  assert.ok(pane.object.material.opacity > 0 && pane.object.material.opacity < .5);
  const pan = x => firstHit(oden, [x, 1.08, .275], [0, -1, 0])?.point.y;
  assert.ok(pan(0) > pan(.22) + .06, 'the centre partition must rise above the well floor');
  assert.ok(pan(0) > pan(-.22) + .06, 'the divider must separate two recessed wells');
});

test('the ramen serving counter sits above both wheel treads', () => {
  const ramen = scene.getObjectByName('yatai_ramen');
  const counter = firstHit(ramen, [-.35, .96, .635], [0, -1, 0]);
  assert.ok(counter && Math.abs(counter.point.y - .79) < .01);
});

test('the ramen cook can reach the burner deck behind the serving counter', () => {
  const ramen = scene.getObjectByName('yatai_ramen');
  const deck = firstHit(ramen, [-.24, 1.08, -.25], [0, -1, 0]);
  assert.ok(deck && Math.abs(deck.point.y - .647) < .01, `burner deck is covered at ${deck?.point.y}`);
});

test('the ramen cart carries squared stools and a stock pot above its steel counter', () => {
  const ramen = scene.getObjectByName('yatai_ramen');
  for (const cx of [-.920, -.307, .307, .920]) {
    for (const dx of [-.135, .135]) {
      for (const z of [.954, 1.218]) {
        const seat = firstHit(ramen, [cx + dx, .51, z], [0, -1, 0]);
        assert.ok(seat && Math.abs(seat.point.y - .46) < .008, 'each square seat reaches all four corners');
      }
    }
  }
  const steel = firstHit(ramen, [.43, .90, .62], [0, -1, 0]);
  assert.equal(steel?.object.material.name, 'Brushed stainless steel');
  assert.ok(steel.object.material.metalness > .35);
  const steam = createTokyoYataiSteam(1);
  const pose = new Matrix4();
  steam.add(pose, 647, 'yatai_ramen');
  steam.update(1);
  steam.mesh.getMatrixAt(0, pose);
  const nozzle = new Vector3().setFromMatrixPosition(pose);
  steam.dispose();
  const stockpot = firstHit(ramen, [nozzle.x, 1.30, nozzle.z], [0, -1, 0]);
  assert.ok(stockpot && stockpot.point.y >= .96, 'the tall stock pot rises above the steel lip');
  assert.ok(Math.abs(stockpot.point.y - nozzle.y) < .035, 'steam starts at the tall pot’s lid');
});

test('the lower ramen cupboard leaves the stockpots visible through the rear opening', () => {
  const ramen = scene.getObjectByName('yatai_ramen');
  for (const x of [-.95, -.65]) {
    const pot = firstHit(ramen, [x, .655, -1], [0, 0, 1]);
    assert.equal(pot?.object.material.name, 'Brushed stainless steel');
    assert.ok(pot.point.z > -.55 && pot.point.z < -.47, 'the stockpot sits inside the cabinet opening');
  }
});

test('the ramen shop curtain frames the serving window with four short, boldly lettered leaves', () => {
  const noren = scene.getObjectByName('yatai_ramen_noren');
  const at = (x, y) => firstHit(noren, [x, y, 1.1], [0, 0, -1]);
  const bounds = new Box3().setFromObject(noren, true);
  const pivot = noren.getWorldPosition(new Vector3());
  assert.ok(Math.abs(bounds.max.y - pivot.y) < .034, 'the animated pivot sits in the bamboo rail');
  assert.ok(bounds.min.y > 1.49, 'the hem leaves the serving window and bowl shelf open');
  assert.ok(bounds.max.x < 1.04, 'the curtain leaves both sides of the service opening visible');
  for (const center of [-.7125, -.2375, .2375, .7125]) {
    let dyed = 0, ink = 0;
    for (let row = 0; row < 12; row++) {
      for (let column = -8; column <= 8; column++) {
        const hit = at(center + column * .023, 1.57 + row * .032);
        const color = hit?.object.geometry.getAttribute('color');
        if (color?.getY(hit.face.a) > .6) ink++;
        else if (color?.getX(hit.face.a) > .12) dyed++;
      }
    }
    assert.ok(ink >= 18 && dyed >= 60, `leaf at ${center} m has ${ink} cream and ${dyed} dyed samples`);
  }
  for (const x of [-.475, 0, .475]) assert.equal(at(x, 1.68), undefined, 'the noren has open gaps');
});

test('the painted strokes of メ do not share a plane where they cross', () => {
  const noren = scene.getObjectByName('yatai_ramen_noren');
  const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1));
  let crossings = 0;
  for (let i = -4; i <= 4; i++) {
    ray.ray.origin.set(.25 + i * .01, 1.75, 1);
    const strokes = ray.intersectObject(noren).filter(hit =>
      hit.object.geometry.getAttribute('color').getY(hit.face.a) > .6);
    if (strokes.length !== 2) continue;
    const relief = strokes[0].point.z - strokes[1].point.z;
    assert.ok(relief >= .001 && relief < .004, `crossing relief must survive quantization, measured ${relief} m`);
    crossings++;
  }
  assert.ok(crossings > 0, 'both pale brush strokes should cover the junction');
});

test('the yatai roof coverings have separate upper and lower surfaces', () => {
  for (const [kind, below, expectedThickness] of [['ramen', 2.37, .025], ['oden', 2.03, .037]]) {
    const stall = scene.getObjectByName(`yatai_${kind}`);
    const above = firstHit(stall, [.14, 3, .38], [0, -1, 0]);
    const inside = firstHit(stall, [.14, below, .38], [0, 1, 0]);
    assert.ok(above && inside, `${kind} should have roof surfaces visible from above and below`);
    const thickness = above.point.y - inside.point.y;
    assert.ok(Math.abs(thickness - expectedThickness) < .002,
      `${kind} roof thickness is ${thickness} m, expected ${expectedThickness} m`);
  }
});

test('all detailed and fallback lanterns have red paper and emit red light', () => {
  const stalls = ['yatai_ramen_lantern', 'yatai_oden_lantern'];
  const detailed = [...stalls, 'paper_lantern_izakaya', 'paper_lantern', 'paper_lantern_round'];
  for (const [kit, names] of [[scene, detailed], [tokyoVendorKit(), stalls]]) {
    for (const name of names) {
      const paper = kit.getObjectByName(name)?.getObjectsByProperty('isMesh', true)
        .find(mesh => mesh.material.name === 'Lantern paper');
      assert.ok(paper, `${name} is missing its paper surface`);
      const colors = paper.geometry.getAttribute('color');
      for (let i = 0; i < colors.count; i++) {
        assert.ok(colors.getX(i) > 12 * Math.max(colors.getY(i), colors.getZ(i)), `${name} paper must be red`);
      }
      const { r, g, b } = paper.material.emissive;
      assert.ok(r > 4 * Math.max(g, b) && paper.material.emissiveIntensity > 0, `${name} must emit red light`);
    }
  }
});

test('the izakaya lantern presents three bold characters across its street-facing paper', () => {
  const lantern = scene.getObjectByName('paper_lantern_izakaya');
  for (const center of [-.245, -.375, -.505]) {
    const strokes = [];
    for (let row = -5; row <= 5; row++) {
      for (let column = -11; column <= 11; column++) {
        const x = column * .01, y = center + row * .01;
        const hit = firstHit(lantern, [x, y, 1], [0, 0, -1]);
        const colors = hit?.object.geometry.getAttribute('color');
        if (colors && colors.getX(hit.face.a) < .022) strokes.push(x);
      }
    }
    assert.ok(strokes.length >= 27 && Math.max(...strokes) - Math.min(...strokes) >= .13,
      `letter at ${center} m needs a wide, heavy ink silhouette, measured ${strokes.length} hits`);
  }
});

test('both stalls fit the placement envelope and preserve their fixture mounts', () => {
  const json = glbJson(buffer);
  for (const [kind, bounds, mounts] of [
    ['ramen', [-1.96, 0, -.86, 2.025, 2.65, 1.24], { lantern: [0, 1.875, .87], noren: [0, 2.02, .77] }],
    ['oden', [-1.315, 0, -.665, 1.44, 2.32, 1.045], { lantern: [-1.05, 1.717, .655], noren: [0, 1.54875, .595] }],
  ]) {
    const key = `yatai_${kind}`;
    const box = new Box3().setFromObject(scene.getObjectByName(key), true);
    for (const [i, value] of [...box.min.toArray(), ...box.max.toArray()].entries()) {
      const inside = i < 3 ? value >= bounds[i] - .006 : value <= bounds[i] + .006;
      const match = Math.abs(value - bounds[i]) < .006;
      // The ramen cart sheds its loose plant and A-frame, which the street places independently.
      assert.ok(kind === 'ramen' && (i === 0 || i === 3) ? inside : match,
        `${key} bound ${i} is ${value}, expected ${bounds[i]}`);
    }
    for (const [part, expected] of Object.entries(mounts)) {
      const { translation } = json.nodes.find(node => node.name === `${key}_${part}`);
      assert.ok(translation.every((value, i) => Math.abs(value - expected[i]) < .003), `${key} ${part} pivot moved: ${translation}`);
    }
  }
});
