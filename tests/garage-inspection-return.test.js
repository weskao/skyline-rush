import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { effectScope, nextTick, ref } from 'vue';
import { useGarageInspectionReturn } from '../src/garage-inspection-return.ts';
import { garageStudioView } from '../src/garage-view-state.ts';

test('inspecting a Store offer returns to the same offer, scroll and focus', async () => {
  globalThis.HTMLElement ??= class {};
  globalThis.document ??= { activeElement: null };
  let focused = 0;
  const trigger = { checkVisibility: () => true, focus: () => { focused++; } };
  const section = ref('store'), nav = ref(undefined), events = [];
  const catalog = ref({ scrollTop: 40, querySelector: () => trigger, contains: () => true });
  const dialog = ref({ open: true, dispatchEvent: event => events.push(event.type) });
  const scope = effectScope();
  const initialPage = garageStudioView.page;
  try {
    const { openCatalogInspection, clearInspectionReturn } = scope.run(() => useGarageInspectionReturn({
      section, catalog, nav, dialog,
      selectSection: next => { clearInspectionReturn(); section.value = next; catalog.value.scrollTop = 0; },
    }));
    openCatalogInspection();
    assert.deepEqual([section.value, events], ['effects', ['garage-preview-inspection']]);
    garageStudioView.page = 'studio';
    await nextTick();
    garageStudioView.page = 'home';
    await nextTick();
    await nextTick();
    assert.deepEqual([section.value, catalog.value.scrollTop, focused], ['store', 40, 1]);
  } finally {
    scope.stop();
    garageStudioView.page = initialPage;
  }
});

test('GaragePanel delegates the inspection return to its own module', () => {
  const panel = readFileSync(new URL('../src/GaragePanel.vue', import.meta.url), 'utf8');
  assert.match(panel, /useGarageInspectionReturn\(/);
  assert.doesNotMatch(panel, /let inspectionReturn/);
});
