import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Scene, ShaderLib } from 'three';
import { createDuneTempestVisualChunk } from '../src/courses/dune-tempest-chunk.ts';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';

test('Dune crosswind preserves its road-frame path with no per-frame position uploads', () => {
  const sample = (_, s) => ({ point: [s, 10, 0], forward: [1, 0, 0], right: [0, 0, 1], up: [0, 1, 0], width: 32 });
  const chunk = createDuneTempestVisualChunk(new Group(), 'stone-ring-corridor', 450, 600, () => 1000, sample, 'high');
  try {
    const dust = chunk.group.getObjectByName('Dune sandstorm wall-on-horizon');
    const position = dust.geometry.getAttribute('position'), anchor = dust.geometry.getAttribute('duneWindAnchor');
    assert.equal(anchor.count,position.count);
    const original=position.array.slice(),version=position.version;
    const shader={vertexShader:ShaderLib.points.vertexShader,fragmentShader:ShaderLib.points.fragmentShader,uniforms:{}};
    dust.material.onBeforeCompile(shader);
    assert.match(shader.vertexShader,/transformed.xz \+= duneWindRight \* lateral/);
    const {duneWindPhase:{value:phase},duneWindRight:{value:right}}=shader.uniforms;
    assert.deepEqual(right.toArray(),[0,1],'use the sampled road-right vector');
    chunk.update(1,'high',false);
    assert.equal(phase.x,1);
    const particleOffset=(seed,samplePhase,speed)=>((seed+samplePhase*speed)%176+176)%176-88;
    assert.ok(particleOffset(anchor.getX(0),phase.x,7.2)-particleOffset(anchor.getX(0),0,7.2)>4);
    for(const time of [1,-410,20,10000,100000]) {
      chunk.update(time,'high',false);
      assert.ok(Math.abs(phase.x)<392 && Math.abs(phase.y)<12,'long-running times keep stable shader precision');
      for(let i=0;i<position.count;i++){
        const offset=particleOffset(anchor.getX(i),phase.x,7.2+(Math.round(anchor.getY(i))%9)*.45);
        assert.ok(Math.abs(offset)<=88 && position.getY(i)-.55>10);
      }
      assert.equal(position.updateRanges.length,0);
      assert.equal(position.version,version);
      assert.deepEqual(position.array,original);
    }
    chunk.update(10000,'high',true);
    assert.equal(dust.geometry.drawRange.count,0);
  }finally{chunk.dispose();}
});

test('Monsoon plunge mist uses one material and swells naturally without lifting the cascade off its anchor', () => {
  const chunk = createMonsoonRuinsChunk({ from: 6600, to: 6840, quality: 'medium' });
  try {
    const mist = chunk.group.getObjectByName('monsoon-mist-sheets');
    assert.equal(mist.children.length, 3);
    const material = mist.children[0].material;
    assert.ok(mist.children.every(mesh => mesh.material === material));
    assert.equal(material.depthWrite, false);
    assert.equal(material.forceSinglePass, true);
    const first = mist.children[0];
    const zero = first.scale.x;
    chunk.update(4, false);
    assert.notEqual(first.scale.x, zero);
    chunk.update(4, true);
    assert.equal(first.scale.x, 1);
    assert.equal(first.scale.y, 1);
  } finally { chunk.dispose(); }
});

test('Skyfall island rock keeps the familiar one instanced mesh with visible strata and a bounded silhouette', () => {
  const world = createSkyfallWorld(new Scene(), 'medium');
  try {
    world.setFocus([{ edgeId: 'a-ground', localS: 1200 }]);
    const rock = world.group.getObjectByName('Skyfall playable hanging island meshes');
    assert.equal(rock.isInstancedMesh, true);
    assert.equal(rock.material.vertexColors, true);
    const colors = rock.geometry.getAttribute('color');
    const position = rock.geometry.getAttribute('position');
    assert.equal(colors.count, position.count);
    const strata = new Set();
    for (let i = 0; i < colors.count; i++) {
      strata.add(colors.getX(i));
      const y = position.getY(i);
      assert.ok(Math.hypot(position.getX(i), position.getZ(i)) <= (0.85 - y) / 1.7 + 1e-5);
    }
    assert.ok(strata.size >= 4, 'multiple rock strata survive in the actual geometry');
  } finally { world.dispose(); }
});
