import test from 'node:test';
import assert from 'node:assert/strict';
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

test('both cars share exactly two colorful garage door state images',async()=>{
 const {readFile,readdir}=await import('node:fs/promises');
 const src=await readFile(new URL('../src/GarageDoorToggle.vue',import.meta.url),'utf8');
 const dir=new URL('../src/assets/garage/doors/',import.meta.url);
 assert.deepEqual((await readdir(dir)).sort(),['door-closed.svg','door-open.svg']);
 assert.doesNotMatch(src,/variant|crimson-gt|roadster/);
 const images=await Promise.all(['door-closed.svg','door-open.svg'].map(async file=>{
   assert.ok(src.includes(file));
   const image=await readFile(new URL(file,dir),'utf8');
   assert.match(image,/viewBox="0 0 40 30"/);
   assert.ok(new Set(image.match(/#[0-9a-f]{6}\b/gi)).size>=5);
   return image;
 }));
 assert.notEqual(...images,'open has its own silhouette');
});
