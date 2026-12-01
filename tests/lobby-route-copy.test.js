import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syncCopiedRouteMap } from '../src/race-lobby-ui.ts';

test('repeated route selection reuses identical SVG while geometry and localized labels invalidate it', () => {
  let clones = 0, replacements = 0;
  const make = (geometry, label) => ({
    geometry, label,
    isEqualNode(other) { return this.geometry === other.geometry && this.label === other.label; },
    cloneNode() { clones++; return make(this.geometry, this.label); },
  });
  const slot = { dataset: {}, firstElementChild: null,
    replaceChildren(...children) { replacements++; this.firstElementChild = children[0] ?? null; } };
  const coast = make('coast path', 'Coast');
  syncCopiedRouteMap(slot, coast, 'coast');
  const original = slot.firstElementChild;
  for (let i = 0; i < 20; i++) syncCopiedRouteMap(slot, coast, 'coast');
  assert.equal(slot.firstElementChild, original);
  assert.equal(clones, 1);
  assert.equal(replacements, 1);
  coast.label = '海岸公路';
  syncCopiedRouteMap(slot, coast, 'coast');
  assert.equal(slot.firstElementChild.label, '海岸公路');
  coast.geometry = 'updated coast path';
  syncCopiedRouteMap(slot, coast, 'coast');
  assert.equal(slot.firstElementChild.geometry, 'updated coast path');
  syncCopiedRouteMap(slot, make('neon path', 'Neon'), 'neon');
  assert.equal(slot.dataset.theme, 'neon');
  syncCopiedRouteMap(slot, null, '');
  syncCopiedRouteMap(slot, null, '');
  assert.equal(slot.firstElementChild, null);
  assert.equal(clones, 4);
  assert.equal(replacements, 5);
});
