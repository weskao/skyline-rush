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

test('the switch offers four colorful image assets, not one reused silhouette',async()=>{
 const {readFile}=await import('node:fs/promises');
 const src=await readFile(new URL('../src/GarageDoorToggle.vue',import.meta.url),'utf8');
 const images=[];
 for(const car of ['roadster','crimson-gt'])for(const position of ['closed','open']){
  const slug=car+'-'+position+'.svg';
  assert.ok(src.includes(slug),'the control imports '+slug);
  const image=await readFile(new URL('../src/assets/garage/doors/'+slug,import.meta.url),'utf8');
  assert.match(image,/viewBox="0 0 40 30"/);
  assert.ok(new Set(image.match(/#[0-9a-f]{6}\b/gi)).size>=5,'different body, window, highlight, and accent colors');
  images.push(image);
 }
 assert.equal(new Set(images).size,4);
});
