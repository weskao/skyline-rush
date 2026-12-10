// Tokyo Afterdark's tower and house/shop detail, measured on the shipped GLB (glTF: y up, street front on +z).
// Tower proportions come from the operator's published figures (333 m tall, Main Deck 150 m, Top Deck 250 m)
// and the 88 m leg spacing recorded in assets-src/tokyo-afterdark/asset-brief.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Raycaster, Vector3 } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { TOKYO_MODEL } from '../src/model-manifest-tokyo.ts';

const kit = (await parseGlb(readFileSync(new URL(`../public/${TOKYO_MODEL.url}`, import.meta.url)))).scene;
kit.updateMatrixWorld(true);

function measure(name) {
  const points = [];
  const materials = new Set();
  let triangles = 0;
  let meshes = 0;
  kit.getObjectByName(name).traverse(mesh => {
    if (!mesh.isMesh) return;
    meshes += 1;
    materials.add(mesh.material.name);
    const { position, color } = mesh.geometry.attributes;
    triangles += (mesh.geometry.index?.count ?? position.count) / 3;
    for (let i = 0; i < position.count; i += 1) {
      const point = new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      point.material = mesh.material.name;
      point.light = (color.getX(i) + color.getY(i) + color.getZ(i)) / 3; // linear COLOR_0
      point.pale = color.getY(i) / color.getX(i);
      points.push(point);
    }
  });
  return { points, materials, triangles, meshes };
}

const span = (points, low, high) => 2 * Math.max(...points.filter(p => p.y >= low && p.y <= high)
  .map(p => Math.max(Math.abs(p.x), Math.abs(p.z))));

for (const [name, ceiling] of [['tower', 4300], ['tower_far', 1508]]) {
  test(`${name} keeps the real tower's splayed-leg profile, deck heights and thin antenna`, () => {
    const { points, materials, triangles } = measure(name);
    const height = Math.max(...points.map(p => p.y));
    assert.ok(Math.abs(height - 167) < .1, `tip at ${height}`);
    const base = span(points, 4.5, 8) / height;
    assert.ok(Math.abs(base - 88 / 333) < .03, `leg span is ${base.toFixed(3)} of the height, real 0.264`);
    const waist = span(points, 48.5, 50.5) / height; // 93 m up, where the lattice has a joint
    assert.ok(waist > .09 && waist < .125, `waist is ${waist.toFixed(3)} of the height`);
    for (const [deck, low, high] of [['Main Deck', 61, 69], ['Top Deck', 112, 119]]) {
      assert.ok(points.some(p => p.material === 'Amber fixtures' && p.y >= low && p.y <= high), `${deck} is lit`);
    }
    assert.ok(span(points, 128.5, 200) <= 8, 'nothing wider than the antenna drum stands above the top deck');
    assert.ok(triangles <= ceiling, `${triangles} triangles`);
    for (const material of materials) {
      assert.ok(['Street structure', 'Amber fixtures', 'Vermilion light', 'Tower wash'].includes(material), material);
    }
  });
}

// The night light is baked into the floodlit steel's corner colours (assets-src/tokyo-afterdark/tower.py `floodlight`):
// brightest over each lamp bank, fading up to the next, and paler on the white paint bands.
for (const name of ['tower', 'tower_far']) {
  test(`${name} carries its floodlight up the steel, brightest over the lamp banks`, () => {
    const steel = measure(name).points.filter(p => p.material === 'Tower wash');
    const mean = (low, high, pick = p => p.light) => {
      const band = steel.filter(p => p.y >= low && p.y <= high);
      assert.ok(band.length > 0, `no floodlit steel at ${low}-${high} m`);
      return band.reduce((sum, p) => sum + pick(p), 0) / band.length;
    };
    // 30-50 m is the orange steel between the arch belt and the white band; the far tower's only joint there is at 49.5 m.
    const body = steel.filter(p => p.y >= 30 && p.y <= 50 && p.pale < .45);
    assert.ok(body.length > 0, 'no orange steel under the white band');
    const dim = body.reduce((sum, p) => sum + p.light, 0) / body.length;
    assert.ok(mean(4, 12) > dim * 1.4, 'the feet are brighter than the steel under the white band');
    assert.ok(mean(68, 76) > dim * 1.4, 'the Main Deck roof bank lights the steel above it');
    assert.ok(mean(160, 167) < mean(120, 130), 'the antenna fades to its tip');
    assert.ok(Math.max(...steel.map(p => p.light)) <= 1 && Math.min(...steel.map(p => p.light)) > .02, 'no steel is unlit');
    // White paint (93-120 m and 160-199 m: y 49.5-62.7 and 82.3-101.4) reflects the lamps paler than the orange.
    // Counted below each deck's own white body, at the joints both LODs have.
    const white = (low, high) => steel.filter(p => p.y >= low && p.y <= high && p.pale > .55).length;
    assert.ok(white(49, 62) >= 16 && white(82, 101) >= 16, 'the white bands are floodlit');
    assert.ok(mean(20, 45, p => p.pale) < .35, 'the body stays orange');
  });
}

test('the detailed tower has four-chord legs and floodlight banks at its feet', () => {
  const { points } = measure('tower');
  // Each leg is a box truss: its fourth chord stands at the corner facing the court, clear of FootTown's walls.
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    assert.ok(points.some(p => p.material === 'Tower wash' && p.y < 8 && p.x * x > 9 && p.x * x < 14 && p.z * z > 9 && p.z * z < 14),
      `leg ${x},${z} has no inner chord`);
    assert.ok(points.some(p => p.material === 'Amber fixtures' && p.y > 4 && p.y < 9 && p.x * x > 0 && p.z * z > 0
      && Math.max(Math.abs(p.x), Math.abs(p.z)) > 15), `leg ${x},${z} has no floodlight bank`);
  }
});

// Kit materials cull back faces, so lattice bracing (`Piece.strap`) must ship both faces: seen through the open
// tower, the far side's straps show their inner face. Trap (2026-12-11): the glTF exporter dropped the reversed
// face that shared the front face's corners, so every strap was drawn from one side only.
test('the tower body bracing is drawn from inside the lattice as well as from outside', () => {
  const tower = kit.getObjectByName('tower');
  const ray = new Raycaster();
  let checked = 0;
  for (const [x, z] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
    const inward = new Vector3(-x, 0, -z);
    for (let y = 25; y <= 61; y += .5) {
      // Each face's centre post runs from the arch belt (40 m) to the Main Deck (120 m) on x/z = 0.
      ray.set(new Vector3(x * 100, y, z * 100), inward);
      ray.near = 0;
      ray.far = Infinity;
      const outer = ray.intersectObject(tower, true)[0];
      if (!outer || Math.abs(outer.point.x * x + outer.point.z * z) < 3) continue; // a gap, past the face
      ray.set(outer.point.clone().addScaledVector(inward, .05), inward.clone().negate());
      ray.far = .1;
      assert.ok(ray.intersectObject(tower, true).length > 0, `face ${x},${z} at ${y} m is open from inside`);
      checked += 1;
    }
  }
  assert.ok(checked >= 200, `only ${checked} bracing hits`);
});

const FRONTAGES = { house_gable: [4.67, 340, 180], house_hip: [4.67, 340, 180], noren_shop: [5.07, 340, 180, 2] }; // the shop lantern is its second draw
for (const [name, [halfWidth, high, medium, draws = 1]] of Object.entries(FRONTAGES)) {
  for (const [node, ceiling] of [[name, high], [`${name}_medium`, medium]]) {
    test(`${node} keeps its footprint, its draws and its triangle ceiling`, () => {
      const { points, triangles, meshes } = measure(node);
      assert.equal(meshes, draws);
      assert.ok(triangles <= ceiling, `${triangles} triangles`);
      assert.ok(Math.max(...points.map(p => Math.abs(p.x))) <= halfWidth + .02, 'side overhang');
      assert.ok(Math.max(...points.map(p => p.z)) <= 5.2 && Math.min(...points.map(p => p.z)) >= -3.5, 'front and back');
    });
  }
}

for (const node of ['house_gable', 'house_gable_medium']) {
  test(`${node} has an upper-floor balcony over the street eave`, () => {
    const { points } = measure(node);
    assert.ok(points.some(p => p.y > 3.4 && p.y < 4.6 && p.z > 3.7 && p.z < 4.3));
  });
}
