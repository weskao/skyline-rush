import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createSprintPlume } from '../src/sprint-plume.ts';
import { Box3, Group, Matrix4, Raycaster, Vector3 } from 'three';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';
import { checkGlb, parseGlb, summarize } from '../scripts/assets/check-glb.mjs';
import { rearPortsOf } from '../src/rear-ports.ts';
import { PAINTS, SOLAR_BADGE_TOP, paintCarModel } from '../src/appearance.ts';

// Sample the actual face after LOD simplification. Five broad roots divide into ten finer tips.
function checkSpokes(rim) {
  const hub = rim.getWorldPosition(new Vector3());
  for (const [radius, count, min, max] of [[.105, 5, .045, .07], [.256, 10, .006, .014]]) {
    const occupied = Array.from({ length: 720 }, (_, i) => {
      const angle = i * Math.PI / 360;
      const origin = new Vector3(.3, radius * Math.cos(angle), radius * Math.sin(angle)).add(hub);
      return new Raycaster(origin, new Vector3(-1, 0, 0)).intersectObject(rim).length > 0;
    });
    assert.equal(occupied.filter((hit, i) => hit && !occupied.at(i - 1)).length, count);
    const width = occupied.filter(Boolean).length * Math.PI / 360 * radius / count;
    assert.ok(width > min && width < max, `width at ${radius} m was ${width} m`);
  }
}

test('Solar Vortex retains its livery, editable paint, four grounded wheels and working ports at both LODs', async () => {
  const entry = MODEL_MANIFEST['solar-vortex-gt'];
  assert.ok(entry);
  let triangles = 60_001;
  for (const url of [entry.url, entry.lods[0].url]) {
    const bytes = await readFile(new URL('../public/' + url, import.meta.url));
    const stats = await summarize(bytes);
    assert.deepEqual(checkGlb(stats, entry), []);
    assert.ok(stats.triangles < triangles);
    triangles = stats.triangles;
    const { scene } = await parseGlb(bytes);
    assert.ok(!scene.getObjectByName('brake_strip'), 'no added centre lamp over the rear badge');
    const body = scene.getObjectByName('body');
    assert.ok(body.material.map && body.geometry.attributes.uv);
    const { metalnessMap, roughnessMap } = body.material;
    assert.ok(metalnessMap && metalnessMap === roughnessMap, 'paint and dark trim share a packed surface map');
    for (const name of ['solar_roof_paint', 'solar_deck_paint']) {
      assert.ok(scene.getObjectByName(name).getObjectByProperty('material', body.material), 'moving panels use the body finish');
    }
    for (const paint of Object.values(PAINTS)) {
      paintCarModel(scene, paint);
      assert.equal('#' + body.material.color.getHexString(), paint.paint);
      assert.equal(body.material.roughness, paint.roughness);
      const shader = { vertexShader: '#include <begin_vertex>', fragmentShader: '#include <map_fragment>' };
      body.material.onBeforeCompile(shader);
      assert.match(shader.fragmentShader, /solarLens/, 'only the atlas lenses and lip lamp respond to braking');
      assert.match(shader.fragmentShader, /solarMask/, "repaint the gold without tinting glass and carbon");
      assert.equal(shader.fragmentShader.split("solarMask =").length, 2, "install once across paint changes");
    }
    scene.updateMatrixWorld(true);
    const glass = scene.getObjectByName('glass_canopy');
    assert.equal(glass?.material.name, 'solar_glass');
    assert.ok(glass.material.transparent && !glass.material.map, 'reflections come from the scene');
    // The crown should stay continuous across the old wiper ridges and the rear vent surround.
    for (const z of [-.65, -.78, -.85]) {
      const height = Array.from({ length: 21 }, (_, i) => {
        const ray = new Raycaster(new Vector3((i - 10) * .05, 2, z), new Vector3(0, -1, 0));
        const pane = ray.intersectObject(glass)[0];
        assert.ok(pane && !(ray.intersectObject(body)[0]?.distance < pane.distance), 'unobstructed windscreen');
        return pane.point.y;
      });
      for (let i = 1; i < height.length - 1; i++) {
        assert.ok(Math.abs(height[i] - (height[i - 1] + height[i + 1]) / 2) < .006, 'smooth glass across the cabin');
      }
    }
    for (const corner of ['fl','fr','rl','rr']) {
      const rim = scene.getObjectByName('wheel_' + corner + '_rim');
      if (corner === 'fr') checkSpokes(rim);
      const face = rim.geometry.attributes.position;
      const depths = [];
      for (let i = 0; i < face.count; i++) {
        const pt = new Vector3().fromBufferAttribute(face, i).applyMatrix4(rim.matrixWorld).sub(rim.parent.getWorldPosition(new Vector3()));
        if (Math.hypot(pt.y, pt.z) < .07) depths.push(Math.abs(pt.x));
      }
      assert.ok(Math.max(...depths) < .112 && depths.length > 0, 'wheel centre recessed inside the lip');
      const tire = scene.getObjectByName('wheel_' + corner + '_tire');
      assert.ok(tire.material.normalMap && tire.material.map, 'rubber retains tread relief and groove shadows');
      const uv = tire.geometry.attributes.uv;
      const span = new Box3().setFromBufferAttribute(tire.geometry.attributes.position);
      assert.ok(span.max.x > .13 && span.min.x < -.13);
      const turns = Array.from({ length: uv.count }, (_, i) => uv.getY(i));
      assert.ok(Math.abs(Math.max(...turns) - Math.min(...turns) - 16) < .01, 'continuous tread around the wheel');
      const box = new Box3().setFromObject(tire, true);
      assert.ok(Math.abs(box.min.y) < .006, corner + ' touches the road');
      assert.ok(box.max.y > .75);
    }
    const ports = rearPortsOf(scene);
    assert.equal(ports.length, 4);
    const parent = new Group(), plume = createSprintPlume(parent, ports);
    for (const [tier, count] of [['boost', 4], ['nitro', 6], ['nitro-boost', 8], ['boost', 4]]) {
      plume.update({ tier, power: 1, reach: 6, time: 1, enabled: true, quality: 1, nitroMix: tier === 'boost' ? 0 : 1 });
      const jets = parent.children.filter(m => m.visible && m.name.startsWith('Cold gas nozzle'));
      assert.equal(jets.reduce((n, jet) => n + jet.count, 0), count, tier);
      const anchor = scene.getObjectByName('nozzle_rear_01').position;
      const secondary = jets.filter(jet => jet.count === 2).map(jet => {
        const transform = new Matrix4();
        jet.getMatrixAt(1, transform);
        assert.ok(transform.elements[10] * jet.scale.z < 3);
        return new Vector3().setFromMatrixPosition(transform).add(jet.position).sub(jets[0].position).add(anchor);
      });
      for (const pos of secondary) {
        assert.ok(Math.abs(pos.y - .33) < .01);
        assert.ok(Math.abs(Math.abs(pos.x) - .4) < .02 || (count === 8 && Math.abs(Math.abs(pos.x) - .53) < .02));
        assert.ok(secondary.some(other => Math.abs(other.x + pos.x) < .001));
        assert.ok(pos.z > 2.35 && pos.z < 2.5);
      }
    }
    plume.reset();
    assert.ok(parent.children.every(mesh => !mesh.visible));
    for (let i = 1; i <= 4; i++) {
      const port = scene.getObjectByName('nozzle_rear_0' + i);
      assert.ok(port.children.length && port.position.z > 2.1);
      assert.ok(scene.getObjectByName('lift_fan_0' + i).children.length);
    }
  }
});

test('both Solar leaves wrap the intake, sill and window arch and keep matching, translucent reveals', async () => {
  const { doorAperture, solarFit } = await import('../src/roadster-door-aperture.ts');
  const { doorPose } = await import('../src/roadster-doors.ts');
  const { addPlayerCarTrim } = await import('../src/player-car-appearance.ts');
  for (const side of [-1, 1]) {
    const closed = doorPose(side, 0, solarFit), open = doorPose(side, 1, solarFit);
    const rear = new Vector3(side, .8, .49).sub(closed.position).applyQuaternion(open.quaternion).add(open.position);
    assert.ok(rear.y > 1.9 && rear.z < -.15 && rear.x * side > 1.12, 'scissor lift');
    const planes = doorAperture(side, solarFit);
    const inside = (y, z, x = .92) => planes.every(plane => plane(new Vector3(side * x, y, z)) > 0);
    assert.ok(inside(.35, .29) && !inside(.35, .46), 'wider sill with a swept rear edge');
    assert.ok(inside(.62, .565) && !inside(.62, .66), 'rear corner at intake');
    assert.ok(inside(.75, .44) && !inside(.75, .56), 'return along the scoop');
    assert.ok(inside(1.23, .39, .67) && !inside(1.3, .39, .65), 'upper rear corner below roof');
    assert.ok(inside(1.14, -.41, .75) && !inside(1.14, -.66, .75), 'raked A pillar');
  }
  const entry = MODEL_MANIFEST['solar-vortex-gt'];
  for (const url of [entry.url, entry.lods[0].url]) {
    const { scene } = await parseGlb(await readFile(new URL('../public/' + url, import.meta.url)));
    addPlayerCarTrim(scene, entry.id);
    const outlines = ['l', 'r'].map(side => {
      const trim = scene.getObjectByName('door_handle_' + side);
      assert.ok(trim.material.transparent && trim.material.opacity < .65);
      assert.ok(trim.material.color.r < .025, 'no pale trim on the carbon or glass');
      const box = new Box3().setFromObject(trim, true);
      assert.ok(box.max.z > .56 && box.max.y > 1.24 && box.min.y < .36);
      return box;
    });
    for (const end of ['min', 'max']) for (const axis of ['y','z'])
      assert.ok(Math.abs(outlines[0][end][axis] - outlines[1][end][axis]) < .004);
  }
});

test('retractable hardtop clears its deck, stows behind the seats and closes without drift', async () => {
  const { bindHardtop } = await import('../src/solar-hardtop.ts');
  const entry = MODEL_MANIFEST['solar-vortex-gt'];
  for (const url of [entry.url, entry.lods[0].url]) {
    const { scene } = await parseGlb(await readFile(new URL('../public/' + url, import.meta.url)));
    const roof = scene.getObjectByName('solar_roof'), deck = scene.getObjectByName('solar_deck');
    scene.updateMatrixWorld(true);
    const height = (x, z) => new Raycaster(new Vector3(x, 2, z), new Vector3(0, -1, 0))
      .intersectObject(deck)[0].point.y;
    for (const side of [-1, 1]) {
      assert.ok(height(0, 1) - height(side * .13, 1) > .04, 'raised spine above the front recess');
      assert.ok(height(side * .31, 1.4) - height(side * .14, 1.4) > .009, 'rear recess inside the shoulder');
      assert.ok(height(side * .31, 1.2) - height(side * .42, 1.2) > .024, 'deep outboard duct');
    }
    const hatch = scene.getObjectByName('solar_hatch');
    assert.ok(hatch?.parent === deck, 'engine cover moves with the deck');
    assert.ok(new Box3().setFromObject(hatch, true).max.z > 1.91, 'include the tapered aft pocket');
    assert.ok(hatch.material.map && hatch.material.normalMap, 'retain Tripo colour and relief on both LODs');
    assert.ok(Math.abs(height(0, 1.90) - 1.043) < .012, 'aft pocket floor follows the scan');
    for (const side of [-1, 1]) {
      assert.ok(height(side * .16, 1.84) - height(side * .14, 1.84) > .023, 'raised rim beside the pocket');
    }
    assert.ok(new Box3().setFromObject(deck, true).max.y < 1.41, 'smooth rear deck without a mast');
    const start = new Box3().setFromObject(roof, true);
    const pose = bindHardtop(scene);
    assert.ok(start.min.y > 1.24 && scene.getObjectByName('solar_cockpit'));
    for (const travel of [.25, .5, .75, 1, .5, 0]) {
      pose(travel);
      scene.updateMatrixWorld(true);
      const box = new Box3().setFromObject(roof, true);
      if (travel === 1) assert.ok(box.max.y < 1 && box.min.z > .55);
      else if (!travel) assert.ok(start.equals(box));
      else assert.ok(deck.rotation.x > .2);
    }
  }
});

// Owner, 2026-12-19: the chase camera shows the tail, so its paint and lip lamp get a finer atlas than the rest
// (assets-src/cars/solar-vortex-gt/tail.py). At the shell's 9 mm a texel the 13 mm lamp blade was a smear.
test('the tail is painted at under 5 mm a texel and its lip lamp lights with the side lenses', async () => {
  const entry = MODEL_MANIFEST['solar-vortex-gt'];
  for (const url of [entry.url, entry.lods[0].url]) {
    const { scene } = await parseGlb(await readFile(new URL('../public/' + url, import.meta.url)));
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName('body'), { position, uv } = body.geometry.attributes, index = body.geometry.index;
    const corner = [0, 1, 2].map(() => new Vector3()), edge = [new Vector3(), new Vector3()];
    let metres = 0, texels = 0;
    for (let i = 0; i < index.count; i += 3) {
      const at = [0, 1, 2].map(k => index.getX(i + k));
      at.forEach((vertex, k) => corner[k].fromBufferAttribute(position, vertex).applyMatrix4(body.matrixWorld));
      if (corner.some(p => p.z < 2 || p.y < .84)) continue; // deck, lip and lamps behind the wing
      metres += edge[0].subVectors(corner[1], corner[0]).cross(edge[1].subVectors(corner[2], corner[0])).length() / 2;
      const [u, v] = [0, 1].map(axis => at.map(vertex => uv.getComponent(vertex, axis) * entry.budgets.textureMaxPx));
      texels += Math.abs((u[1] - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (v[1] - v[0])) / 2;
    }
    const size = 1000 * Math.sqrt(metres / texels);
    assert.ok(metres > .5 && size < 5, `${url}: ${metres.toFixed(2)} m2 of tail at ${size.toFixed(2)} mm a texel`);
    // The lamp mask's badge cut-out ends between the badge (top 0.97 m) and the lip lamp (from 1.008 m).
    const top = SOLAR_BADGE_TOP * body.scale.y + body.position.y;
    assert.ok(top > .975 && top < 1.005, `${url}: badge cut-out ends at ${top.toFixed(3)} m`);
  }
});
