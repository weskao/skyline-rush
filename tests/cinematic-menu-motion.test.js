import assert from 'node:assert/strict';
import test from 'node:test';
import { menuReturnVector } from '../src/menu-motion.ts';

test('desktop chooser exits move back toward the opener with a restrained travel', () => {
  assert.deepEqual(menuReturnVector({ surface: 'track', compact: false, calm: false }), { translate: '18px 0', opacity: 0 });
  assert.deepEqual(menuReturnVector({ surface: 'mode', compact: false, calm: false }), { translate: '-16px 0', opacity: 0 });
});
test('compact and hinge layouts avoid lateral travel; reduced motion avoids all translation', () => {
  for (const surface of ['track', 'mode']) {
    assert.deepEqual(menuReturnVector({ surface, compact: true, calm: false }), { translate: '0 8px', opacity: 0 });
    assert.deepEqual(menuReturnVector({ surface, compact: false, calm: true }), { opacity: 0 });
  }
});
