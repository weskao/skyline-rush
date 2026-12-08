import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('trial expiry scheduling belongs to the open Garage session', () => {
  const source = readFileSync(new URL('../src/garage-car-actions.ts', import.meta.url), 'utf8');
  assert.match(source, /if \(panel\.open && access === 'trial' && startedAt !== undefined\)/);
  assert.match(source, /panel\.addEventListener\('close', \(\) => \{ if \(!panel\.open\) clearTimeout\(expiry\); \}\)/);
});
