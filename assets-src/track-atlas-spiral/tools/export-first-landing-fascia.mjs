import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { Matrix4, Scene, Vector3 } from 'three';
import * as runtime from '../../../src/sky-scene.js';

const [output, variant, ...extra] = process.argv.slice(2);
assert.ok(output && !extra.length && (variant === undefined || ['--second','--third'].includes(variant)),
  'Usage: node export-first-landing-fascia.mjs <output.json> [--second|--third]');
const fascia = variant === '--third' ? runtime.SPIRAL_THIRD_LANDING_FASCIA
  : variant === '--second' ? runtime.SPIRAL_SECOND_LANDING_FASCIA : runtime.SPIRAL_FIRST_LANDING_FASCIA;
assert.ok(fascia, 'Selected receiving fascia is not available in this game revision');
const course = runtime.createSkyScene(new Scene());
try {
  const sample = fascia.at - 40, step = 10;
  const first = Math.max(0, Math.floor((sample - 140) / step) * step);
  const slot = (Math.round(fascia.at / step) * step - step - first) / step * 2 + (fascia.slotSide ?? 0);
  course.update(sample, 'high', false);
  const rails = course.parts.group.children.find(o => o.isInstancedMesh && o.material === course.parts.trim.rails);
  assert.ok(rails && slot >= 0 && slot < rails.count);
  const matrix = new Matrix4();
  rails.getMatrixAt(slot, matrix);
  const measured = new Vector3().setFromMatrixScale(matrix).toArray();
  assert.ok(measured.every((n, i) => Math.abs(n - [fascia.width, fascia.height, fascia.depth][i]) < .001));
  const corners = [
    [-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],
    [-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5],
  ];
  const vertices = corners.map(v => {
    const {x,y,z} = new Vector3(...v).applyMatrix4(matrix);
    return [x,-z,y];
  });
  const faces = [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]];
  await writeFile(output, JSON.stringify({units:'metres', collision:false, fascia, vertices, faces},null,2)+'\n');
} finally { course.dispose(); }
