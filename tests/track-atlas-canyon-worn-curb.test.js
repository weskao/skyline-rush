import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, BufferGeometry, Float32BufferAttribute, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, ShaderLib } from 'three';
import { createClassicRoadRender } from '../src/classic-road-render.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { RACE_TRACKS } from '../src/race-tracks.ts';

const segments = 8, route = classicRoadRoute('canyon');
function rig() {
  const box = new BoxGeometry(1, 1, 1), material = new MeshStandardMaterial(), road = new Mesh(new BufferGeometry(), material);
  for (const [label, size] of [['position', 3], ['normal', 3], ['uv', 2]])
    road.geometry.setAttribute(label, new Float32BufferAttribute(Array((segments + 1) * 2 * size).fill(0), size));
  road.geometry.setIndex(Array(segments * 6).fill(0));
  const mesh = () => new InstancedMesh(box, new MeshBasicMaterial(), segments * 3);
  const curbs = new InstancedMesh(box, material, segments * 2), centres = [];
  const render = createClassicRoadRender({ road, curbs, laneLines: mesh(), edgeLines: mesh(), railLights: mesh(), tunnelRoofs: mesh(),
    tunnelWalls: mesh(), shortcutDeck: mesh(), surfaceMarks: mesh() }, segments,
  (target, index, x, y, z) => { if (target === curbs) centres[index] = [x + curbs.origin[0], z + curbs.origin[1]]; }, .2);
  const shader = { ...ShaderLib.standard, uniforms: {} };
  material.onBeforeCompile(shader);
  const drive = distance => {
    curbs.origin = route.point(Math.floor(distance / 12) * 12);
    render.update('canyon', route, distance, RACE_TRACKS.canyon.sections, false, true, true, false, 0, true);
    return centres.map(centre => [...centre]);
  };
  return { shader, drive };
}

test('every cast block keeps its own damage while the kerb window scrolls past the car', () => {
  const { shader, drive } = rig(), row = shader.uniforms.atlasCanyonCurbRow;
  assert.ok(row, 'the kerb face needs the absolute row of its first strip');
  assert.match(shader.vertexShader, /gl_InstanceID/);
  const seen = new Map();
  for (const distance of [4300, 4312, 4330, 4351]) for (const [i, centre] of drive(distance).entries()) {
    const block = `${row.value + Math.floor(i / 2)}/${i % 2}`, before = seen.get(block);
    if (before) assert.ok(Math.hypot(before[0] - centre[0], before[1] - centre[1]) < .01, `block ${block} moved`);
    seen.set(block, centre);
  }
  assert.ok(seen.size > segments * 2, 'the window scrolled');
});

test('the kerb face has whole painted blocks, worn paint, broken edges and blown sand', () => {
  const { shader } = rig();
  for (const term of ['wornPaint', 'brokenEdge', 'blownSand']) assert.match(shader.fragmentShader, new RegExp(`float ${term}`));
});

test('the kerb concrete is sandy enough to stay warm under the blue skylight', () => {
  const [, r, , b] = rig().shader.fragmentShader.match(/vec3 stone = vec3\(([\d.]+),([\d.]+),([\d.]+)\)/).map(Number);
  assert.ok(r / b > 1.8, `red to blue ${(r / b).toFixed(2)}`);
});
