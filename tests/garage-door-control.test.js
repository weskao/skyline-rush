import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {createGarageDoorControl} from '../src/garage-door-control.ts';
function clock(){
 let task;
 return {later: fn=>(task=fn,1), cancel:()=>{task=undefined},finish:()=>task?.()};
}
test('Garage Home holds the dedicated camera until a visible close has finished',()=>{
 const c=clock();let refreshed=0;
 const d=createGarageDoorControl(()=>{refreshed++;},c.later,c.cancel);
 d.sync('roadster',true);
 assert.equal(d.toggle(true),true);
 assert.equal(d.open,true);
 assert.equal(d.homeStage,true);
 assert.equal(d.toggle(true),true);
 assert.equal(d.open,false);
 assert.equal(d.homeStage,true,'do not cut away before the door animation ends');
 c.finish();
 assert.equal(d.homeStage,false);assert.equal(refreshed,1);
});
test('switching model or leaving ground clears an open preview and cancels stale timers',()=>{
 const c=clock(),d=createGarageDoorControl(()=>{},c.later,c.cancel);
 d.sync('roadster',true);d.toggle(true);
 d.sync('crimson-gt',true);
 assert.equal(d.open,false);assert.equal(d.homeStage,false);
 d.toggle(false);
 assert.ok(d.open);
 d.sync('crimson-gt',false);
 assert.ok(!d.open);assert.ok(!d.toggle(true));
});
test('returning from Inspect keeps the open selected car visible on Garage Home',()=>{
 const c=clock(),d=createGarageDoorControl(()=>{},c.later,c.cancel);
 d.sync('crimson-gt',true);
 d.toggle(false);
 d.enterHome();
 assert.equal(d.open,true);
 assert.equal(d.homeStage,true);
 d.toggle(true);
 assert.equal(d.homeStage,true);
 c.finish();
 assert.equal(d.homeStage,false);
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
  const control = createGarageDoorControl(() => {}, () => 0, () => {});
  for (const id of ['unregistered-car', 'constructor', '__proto__']) {
    assert.equal(hasDoors(id), false);
    control.sync(id, true);
    assert.equal(control.toggle(false), false, 'unsupported car has no working action');
  }
  control.sync('riftfin-t2', false);
  assert.equal(control.toggle(false), false, 'no doors while flying');
  assert.equal(control.open, false);
  control.sync('riftfin-t2', true);
  assert.equal(control.toggle(false), true);
  assert.equal(control.open, true);
  control.sync('crimson-gt', true);
  assert.equal(control.toggle(false), true);
  assert.equal(control.open, true);
  const panel = readFileSync(new URL('../src/GaragePanel.vue', import.meta.url), 'utf8');
  assert.match(panel, /const canPreviewDoors = computed\(\(\) => hasDoors\(shownCar.value\)\)/);
  assert.match(panel, /<GarageDoorToggle v-if="canPreviewDoors"/);
});
