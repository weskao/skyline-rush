import assert from 'node:assert/strict';
import test from 'node:test';
import { createVolcanicCrownChunk } from '../src/courses/volcanic-crown-scene.ts';
import { sampleVolcanicRoute } from '../src/courses/volcanic-crown.ts';

test('Volcanic late descent connects an exposed approach to the established left caldera rim', () => {
  const entry=createVolcanicCrownChunk('ground-9',0,'medium');
  const previous=createVolcanicCrownChunk('ground-8',6,'medium');
  const g=entry.group.getObjectByName('left-terrain').geometry;
  const prior=previous.group.getObjectByName('left-terrain').geometry;
  try {
    const u=g.userData;
    assert.equal(u.descentWallSections?.[0],120,'cover the exposed approach before the pre-existing late rim');
    assert.equal(u.descentWallSections.at(-1),240);
    assert.equal(prior.userData.descentWallSections,undefined,'keep the previous crest open and unobstructed');
    const rows=u.descentWallSections.length, a=g.attributes.position;
    assert.ok(rows<=11&&u.descentWallEnd-u.descentWallStart===6*rows,'bounded faceting in the existing terrain batch');
    const f=sampleVolcanicRoute('ground-9',240);
    const shoulder=a.getY(u.descentWallEnd-3);
    assert.ok(shoulder-f.point[1]>10,'the downslope now has a substantial side silhouette');
    assert.equal(entry.group.children.filter(n=>n.name==='left-terrain').length,1);
    assert.equal(entry.group.getObjectByName('right-terrain').geometry.userData.descentWallSections,undefined,'the lava side stays open');
  }finally{entry.dispose();previous.dispose();}
});
