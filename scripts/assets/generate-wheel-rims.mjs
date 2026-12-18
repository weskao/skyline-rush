// Export the editable Blender source to a review directory before replacing any game asset.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { Vector3 } from 'three';
import { CARS } from '../../src/car-catalog.ts';
import { WHEEL_RIMS } from '../../src/wheel-rim-catalog.ts';
import { createRimFitter } from '../../src/wheel-rim-fit.ts';
import { readWheelGlb } from '../../tests/helpers/wheel-rim-glb.js';

const root = resolve(import.meta.dirname, '../../assets-src/wheel-rims');
const output = resolve(process.argv.slice(2).find(arg => !arg.startsWith('--')) ?? 'artifacts/wheel-rims');
for (const dir of [root, resolve('public')]) {
  if (output === dir || output.startsWith(dir + sep)) throw new Error('Choose a separate review directory');
}
mkdirSync(output, { recursive: true });
const blender = (...args) => execFileSync(process.env.BLENDER_BIN ?? 'blender',
  ['--background', '--factory-startup', '--python-exit-code', '1', ...args], { stdio: 'inherit' });

if (process.argv.includes('--rebuild-master')) {
  const datum = resolve(output, 'datum.glb');
  writeFileSync(datum, execFileSync('git', ['show', 'eeaaf2ed34c948473bbc18a73a7c272acabfba91:public/models/wheel-rims/bridge-5.glb']));
  const template = (await readWheelGlb(datum)).scene.getObjectByName('rim_finish');
  const fitter = createRimFitter();
  const fixtures = {};
  for (const [car, { model }] of Object.entries(CARS)) {
    const { scene } = await readWheelGlb(`public/models/cars/${model}/${model}.glb`);
    const undo = fitter.mount(scene, car, template);
    if (!undo) throw new Error('No wheel fixture for ' + car);
    scene.updateMatrixWorld(true);
    const wheel = scene.getObjectByName('wheel_fl');
    const rim = wheel.getObjectByName('custom_wheel_rim');
    wheel.traverseVisible(mesh => {
      if (!mesh.isMesh || mesh === rim) return;
      const { index, attributes: { position } } = mesh.geometry;
      const points = Array.from({ length: position.count }, (_, i) =>
        rim.worldToLocal(mesh.localToWorld(new Vector3().fromBufferAttribute(position, i))).toArray());
      const faces = Array.from({ length: (index?.count ?? position.count) / 3 }, (_, i) =>
        [0, 1, 2].map(j => index ? index.getX(i * 3 + j) : i * 3 + j));
      fixtures[model + '.' + mesh.name] = [points, faces];
    });
    undo();
  }
  fitter.dispose();
  writeFileSync(resolve(output, 'fixtures.json'), JSON.stringify(fixtures));
  blender('--python', resolve(root, 'build.py'), '--', output);
}
const master = resolve(process.argv.includes('--rebuild-master') ? output : root, 'wheel-rims.blend');
blender(master, '--python', resolve(root, 'export.py'), '--', output, ...WHEEL_RIMS.map(rim => rim.file));
