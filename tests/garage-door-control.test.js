import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {createGarageDoorControl} from '../src/garage-door-control.ts';
test('door intent only toggles the grounded selected car', () => {
 const control = createGarageDoorControl();
 assert.equal(control.toggle(),false);
 control.sync('roadster',true);
 assert.equal(control.toggle(),true);
 assert.equal(control.open,true);
 control.sync('roadster',true);
 assert.equal(control.open,true,'refreshing the same car does not close the doors');
 assert.equal(control.toggle(),true);
 assert.equal(control.open,false);
});
test('switching model or leaving ground clears an open preview', () => {
 const control = createGarageDoorControl();
 control.sync('roadster',true);
 control.toggle();
 control.sync('crimson-gt',true);
 assert.equal(control.open,false);
 assert.equal(control.toggle(),true);
 control.sync('crimson-gt',false);
 assert.equal(control.open,false);
 assert.equal(control.toggle(),false);
});

test('both cars share exactly two compact transparent PNG door state images', async()=>{
 const {readFile,readdir}=await import('node:fs/promises');
 const src=await readFile(new URL('../src/GarageDoorToggle.vue',import.meta.url),'utf8');
 const dir=new URL('../src/assets/garage/doors/',import.meta.url);
 const files=['door-closed.png','door-open.png'];
 assert.deepEqual((await readdir(dir)).sort(),files);
 assert.doesNotMatch(src,/variant|crimson-gt|roadster/);
 const images=await Promise.all(files.map(async file=>{
   assert.ok(src.includes(file));
   const image=await readFile(new URL(file,dir));
   assert.equal(image.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
   assert.equal(image.subarray(12,16).toString(),'IHDR');
   assert.deepEqual([image.readUInt32BE(16),image.readUInt32BE(20),image[25]],[128,96,6],
     'same device-independent framing and an RGBA channel');
   assert.ok(image.length<24*1024,'the small button should not import the master artwork');
   return image;
 }));
 assert.ok(!images[0].equals(images[1]),'open has its own silhouette');
});

test('every car opens its doors on the ground and never in the air', async () => {
  const { hasDoors } = await import('../src/car-catalog.ts');
  assert.deepEqual(['roadster', 'crimson-gt', 'riftfin-t2', 'cyan-widebody-gt', 'unregistered-car'].map(hasDoors), [true, true, true, true, false]);
  const control = createGarageDoorControl();
  for (const id of ['unregistered-car', 'constructor', '__proto__']) {
    assert.equal(hasDoors(id), false);
    control.sync(id, true);
    assert.equal(control.toggle(), false, 'unsupported car has no working action');
  }
  control.sync('riftfin-t2', false);
  assert.equal(control.toggle(), false, 'no doors while flying');
  assert.equal(control.open, false);
  control.sync('riftfin-t2', true);
  assert.equal(control.toggle(), true);
  assert.equal(control.open, true);
  control.sync('crimson-gt', true);
  assert.equal(control.toggle(), true);
  assert.equal(control.open, true);
  const panel = readFileSync(new URL('../src/GaragePanel.vue', import.meta.url), 'utf8');
  assert.match(panel, /const canPreviewDoors = computed\(\(\) => hasDoors\(shownCar.value\)\)/);
  assert.equal(panel.match(/<GarageDoorToggle\b/g)?.length, 1, 'one operable door switch and no duplicate IDs');
  assert.match(panel, /<GarageDoorToggle v-if="canPreviewDoors"[\s\S]*?:disabled="garageStudioView.mode === 'flight'" \/>\s*<GarageViewOptions/,
    'the car door remains available while the compact View options menu is closed');
});
