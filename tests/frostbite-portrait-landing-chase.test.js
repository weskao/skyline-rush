import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { FROSTBITE_TRACK } from '../src/courses/frostbite-race.ts';
import * as cameraRig from '../src/race-camera.ts';

test('portrait chase frames the Frostbite player as the last shortcut returns to the road',()=>{
  const perspective=new PerspectiveCamera(64,390/844,.1,3000);
  perspective.position.set(-11.951233518434519,7.240709732656843,4.883966047956621);
  perspective.quaternion.copy(new Quaternion(-.052055188277657066,-.5207899324950717,-.0318376706460224,.8515013014159121));
  const car=new Vector3(-3.869588698408002,4.827659513510983,-3.121429423995046);
  const aim=perspective.getWorldDirection(new Vector3()).multiplyScalar(33).add(perspective.position);
  perspective.updateMatrixWorld(true);
  assert.ok(car.clone().project(perspective).x < -1,'the captured legacy camera loses the player center');
  assert.equal(typeof cameraRig.inPortraitShortcutLanding,'function');
  assert.equal(cameraRig.inPortraitShortcutLanding(FROSTBITE_TRACK.sections,9323.00625,4.859,perspective.aspect),true);
  assert.equal(cameraRig.inPortraitShortcutLanding(FROSTBITE_TRACK.sections,9323.00625,4.859,844/390),false);
  assert.equal(cameraRig.inPortraitShortcutLanding(FROSTBITE_TRACK.sections,9323.00625,0,perspective.aspect),false);
  assert.equal(cameraRig.inPortraitShortcutLanding(FROSTBITE_TRACK.sections,9530,3,perspective.aspect),false);
  const oldEye=perspective.position.clone(), oldY=aim.y;
  cameraRig.frameChaseSightline(perspective.position,aim,car,perspective.aspect,perspective.fov,.56);
  perspective.lookAt(aim);perspective.updateMatrixWorld(true);
  assert.ok(Math.abs(car.clone().project(perspective).x)<.63);
  assert.deepEqual(perspective.position,oldEye);
  assert.equal(aim.y,oldY);
});
