// Every kerb, paving and edge-line box was 12 m long and straight, so on the outside of a bend each one stopped before
// the next began: a slit across the pavement up to 1.3 m wide (Taipei 1.896 km), and a broken white line.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Scene, Vector3 } from 'three';
import { createWorldTourScene } from '../src/world-tour-scene.js';
import { RACE_TRACKS } from '../src/game.js';

const ROWS = 138, STEP = 12;
const box = new Matrix4(), across = new Vector3(), up = new Vector3(), along = new Vector3();
// The outer top corner at the far (+1) or near (-1) end of one drawn box, and the box's own unit forward.
function corner(mesh, index, side, end, travel) {
  mesh.getMatrixAt(index, box); box.extractBasis(across, up, along);
  const ahead = along.dot(travel) < 0 ? -1 : 1, centre = new Vector3().setFromMatrixPosition(box);
  return { forward: along.clone().normalize().multiplyScalar(ahead),
    at: centre.addScaledVector(across, side * .5).addScaledVector(up, .5).addScaledVector(along, end * ahead * .5) };
}

test('kerbs, paving and edge lines meet at every joint of every bend', () => {
  const scene = new Scene(), tour = createWorldTourScene(scene);
  const [kerbs, paving, marks] = scene.getObjectByName('World Tour authored scenery').children.filter(o => o.isInstancedMesh);
  assert.equal(paving.name, 'World Tour sidewalk');
  const travel = new Vector3(), a = new Vector3(), b = new Vector3();
  for (const id of ['taipei', 'tokyo', 'alpine', 'coastal', 'cosmic']) for (const quality of ['low', 'high']) {
    let widest = 0, where = '';
    for (let distance = 160; distance < RACE_TRACKS[id].length; distance += (ROWS - 2) * STEP) {
      tour.update(id, distance, quality);
      const start = Math.floor(distance / STEP) * STEP - 160;
      // Each row draws a kerb and a paving box per side, and three marks: left edge, centre, right edge.
      const parts = [['kerb', kerbs, 2], ['paving', paving, 2]];
      if (!['taipei', 'tokyo'].includes(id)) parts.push(['edge line', marks, 3]);
      for (const [name, mesh, perRow] of parts) if (mesh.visible)
        for (let row = 0; row < ROWS - 1; row++) for (const side of [-1, 1]) {
          const index = row * perRow + (side === 1 ? perRow - 1 : 0);
          travel.subVectors(b.setFromMatrixPosition((mesh.getMatrixAt(index + perRow, box), box)),
            a.setFromMatrixPosition((mesh.getMatrixAt(index, box), box)));
          const here = corner(mesh, index, side, 1, travel), next = corner(mesh, index + perRow, side, -1, travel);
          const open = next.at.sub(here.at).dot(here.forward);
          if (open > widest) { widest = open; where = `${name} ${side < 0 ? 'left' : 'right'} at ${start + (row + 1) * STEP} m`; }
        }
    }
    assert.ok(widest < .02, `${id} ${quality}: ${widest.toFixed(2)} m open, ${where}`);
  }
});

test('the edge lines behind the starting grid run into the first row', () => {
  const scene = new Scene(), tour = createWorldTourScene(scene);
  const marks = scene.getObjectByName('World Tour authored scenery').children.filter(o => o.isInstancedMesh)[2];
  const travel = new Vector3(), a = new Vector3(), b = new Vector3();
  for (const id of ['alpine', 'coastal', 'cosmic']) {
    tour.update(id, 0, 'low'); // Low draws no extra marks after the grid rows
    const last = marks.count / 3 - 1;
    assert.ok(last >= ROWS, `${id}: no grid rows`);
    for (const side of [-1, 1]) {
      const from = last * 3 + (side === 1 ? 2 : 0), to = side === 1 ? 2 : 0;
      travel.subVectors(b.setFromMatrixPosition((marks.getMatrixAt(to, box), box)),
        a.setFromMatrixPosition((marks.getMatrixAt(from, box), box)));
      const here = corner(marks, from, side, 1, travel), next = corner(marks, to, side, -1, travel);
      const open = next.at.sub(here.at).dot(here.forward);
      assert.ok(open < .02, `${id} ${side < 0 ? 'left' : 'right'}: ${open.toFixed(2)} m open behind the grid`);
    }
  }
});
