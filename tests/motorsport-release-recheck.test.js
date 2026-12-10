import { test } from 'node:test';
import assert from 'node:assert/strict';
import { releaseRecheckProblems } from '../scripts/check-motorsport-release.mjs';

const todo = '## Scope and checklist\n### 01 — Design\n- [x] Verified UI\n';
const register = '## Deferred visual, input and feature acceptance\n- [x] **01-01 — Design:** Reviewed on release commit.\n';

test('release allows completed development and manual checks', () => {
  assert.deepEqual(releaseRecheckProblems(todo, register), []);
});
test('release refuses unchecked implementation, provisional items and unverified rechecks', () => {
  const problems = releaseRecheckProblems(todo + '- [ ] Full CI\n- [x] **PROVISIONAL — RELEASE RECHECK (01-01).** Design\n', register.replace('[x]', '[ ]'));
  assert.equal(problems.length, 3);
  assert.match(problems.join('\n'), /Full CI/);
  assert.match(problems.join('\n'), /PROVISIONAL/);
  assert.match(problems.join('\n'), /01-01/);
});
test('release refuses absent or accidentally emptied checklist', () => {
  for (const [a, b] of [['', register], [todo, ''], ['## Scope and checklist\n', register], [todo, '## Deferred visual, input and feature acceptance\n']]) {
    assert.ok(releaseRecheckProblems(a, b).length > 0);
  }
});
