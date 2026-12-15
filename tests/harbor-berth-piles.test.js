import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarborServiceBerths, showHarborServiceBerths } from '../src/harbor-service-berths.ts';

test('two seaward piles rise past the second deck while their feet and other supports stay fixed', () => {
  const mesh = createHarborServiceBerths();
  try {
    const parts = mesh.userData.wharfParts, position = mesh.geometry.getAttribute('position');
    assert.equal(parts.length,37);
    assert.equal(mesh.geometry.index.count,37*36);
    const piles = parts.filter(part=>part.name==='concrete support pile');
    assert.equal(piles.length,8);
    for (const part of piles) {
      const y = Array.from({length:part.count}, (_,i)=>position.getY(part.first+i));
      const extended = [600,672].includes(part.first);
      assert.ok(Math.abs(Math.min(...y)+1.73)<1e-5);
      assert.ok(Math.abs(Math.max(...y)-(extended?1.99:.39))<1e-5,`pile ${part.first}`);
      if (extended) assert.equal(part.anchor,1516.7);
    }
    assert.equal(showHarborServiceBerths(1478,'low'),false);
    assert.equal(showHarborServiceBerths(1478,'medium'),true);
  } finally { mesh.geometry.dispose();mesh.material.dispose(); }
});
