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

test('a surface enters with the same move family it leaves with: lateral on wide, short vertical on compact and hinged panes', async () => {
  const { readFile } = await import('node:fs/promises');
  const { COMPACT_MENU_QUERY } = await import('../src/menu-motion.ts');
  const css = await readFile(new URL('../src/menu-motion.css', import.meta.url), 'utf8');
  assert.match(css, /from \{ opacity: \.72; translate: var\(--menu-travel, 18px\) var\(--menu-rise, 0px\); \}/);
  const compact = css.indexOf(`@media ${COMPACT_MENU_QUERY}`);
  assert.ok(compact > 0, 'the entrance uses the exit\'s compact breakpoint');
  const block = css.slice(compact, css.indexOf('}', css.indexOf('{', css.indexOf('{', compact) + 1)) + 1);
  assert.match(block, /--menu-travel: 0px; --menu-rise: 8px;/);
  const hinged = css.slice(css.indexOf('body[data-fold-axis]'));
  assert.match(hinged.slice(0, 220), /--menu-travel: 0px; --menu-rise: 8px;/, 'a hinged pane moves vertically at any width');
  assert.doesNotMatch(css, /--menu-travel: 10px/, 'no compact lateral entrance left');
});
