import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('scenario 1 — Full-screen entry has distinct Home and Studio and no extra canvas', () => {
  const vue = readFileSync(new URL('../src/GaragePanel.vue', import.meta.url), 'utf8');
  assert.match(vue, /id="garage-studio-open"/);
  assert.match(vue, /:data-page="garageStudioView\.page"/);
  assert.match(vue, /height:\s*100dvh/);
  assert.equal((vue.match(/id="garage-preview"/g) ?? []).length, 1);
});
test('scenario 4 — Navigation offers keyboard controls and clear path back', () => {
  const vue = readFileSync(new URL('../src/GaragePanel.vue', import.meta.url), 'utf8');
  for (const id of ['garage-studio-back','garage-angle-next','garage-zoom-in','garage-reset']) assert.ok(vue.includes('id="'+id+'"'));
});
test('Studio offers a wing toggle wired to the camera state and the stage', () => {
  const read = name => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
  assert.match(read('GaragePanel.vue'), /id="garage-wing"[^>]*:aria-checked="garageStudioView\.wing"/);
  assert.match(read('garage-ui.ts'), /#garage-wing[\s\S]*toggleGarageWing/);
  assert.match(read('garage-stage.ts'), /state\.wing/);
});

test('Garage Home keeps one labeled switch for ground and flight poses', () => {
  const vue = readFileSync(new URL('../src/GaragePanel.vue', import.meta.url), 'utf8');
  const actions = vue.match(/<button[^>]*data-garage-mode[^>]*>[\s\S]*?<\/button>/g) ?? [];
  assert.equal(actions.length, 1);
  assert.match(actions[0], /:data-garage-mode="nextPose"/);
  assert.match(actions[0], /v-show="!isInspect".*role="switch"/);
  assert.match(actions[0], /:aria-checked="garageStudioView.mode === 'flight'"/);
  assert.match(actions[0], /<CollectibleIcon :name="pose" \/>/);
});

test('Garage history listener is attached only during an open visit and queued focus cannot escape its page', () => {
  const source = readFileSync(new URL('../src/garage-ui.ts', import.meta.url), 'utf8');
  const open = source.slice(source.indexOf("$('#garage-button').addEventListener("), source.indexOf("$('#garage-studio-open').addEventListener("));
  assert.match(open, /garageScreen\.showModal\(\);[\s\S]*window\.addEventListener\('popstate', onGarageBack\)/);
  assert.equal([...source.matchAll(/window\.addEventListener\('popstate', onGarageBack\)/g)].length, 1);
  assert.match(source, /garageScreen\.addEventListener\('close', \(\) => \{\s*if \(garageScreen\.open\) return;[^\n]*\s*window\.removeEventListener\('popstate', onGarageBack\)/);
  assert.match(source, /queueMicrotask\(\(\) => \{\s*if \(!garageScreen\.open \|\| garageStudioView\.page !== page\) return;[^{}]*\btarget\.checkVisibility\(\)\) target\.focus/);
});
