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
test('v0.35.0, v0.35.1 and v0.36.0 defer marked Stage 18 work while keeping current acceptance required', () => {
  const postponed = 'Finish Stage 18 redesign <!-- Stage 18 deferred from v0.35.0 -->';
  const stage18 = todo + `- [ ] ${postponed}\n- [ ] Review shipped Garage\n`;
  const activeRegister = register + `- [ ] Current visuals <!-- Stage 18 deferred from v0.35.0 -->\n`;
  for (const version of ['v0.35.0', 'v0.35.1', 'v0.36.0']) {
    assert.deepEqual(releaseRecheckProblems(stage18, activeRegister, version), [
      'TODO.md: Review shipped Garage',
      'release-recheck.md: Current visuals <!-- Stage 18 deferred from v0.35.0 -->',
    ]);
  }
  for (const version of [undefined, 'v0.35.2', 'v0.36.1', 'v0.37.0']) {
    assert.ok(releaseRecheckProblems(stage18, activeRegister, version).includes(`TODO.md: ${postponed}`));
  }
});
test('release refuses absent or accidentally emptied checklist', () => {
  for (const [a, b] of [['', register], [todo, ''], ['## Scope and checklist\n', register], [todo, '## Deferred visual, input and feature acceptance\n']]) {
    assert.ok(releaseRecheckProblems(a, b).length > 0);
  }
});
