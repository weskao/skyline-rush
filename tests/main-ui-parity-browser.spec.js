import { test, expect } from './helpers/test.js';
import { readFileSync } from 'node:fs';

const baseline = JSON.parse(readFileSync(new URL('./fixtures/main-ui-contract.json', import.meta.url), 'utf8'));

// Strict main bd71ac8 baseline plus the intentional cda325e camera layout, 034f0de phone intro scroll-edge, mid-race VFX row, What's New video clip and gradient bar, phone AIRFLOW telemetry strip, Photo Studio responsive panel every-device race HUD spacing and keyboard-only focus ring corrections, and the user-approved 10A mode-first order (mode → track → rules row → Start). Shared result wrapping and feature-specific additions are recorded in the fixture. The speed caption is a div so it can reserve two lines (7822edf).
// Keep all element and stylesheet checks; physical-device approval is a separate gate.
test('Vue migration preserves the recorded element order, roles and CSS hooks', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#start-button')).toBeVisible();
  const actual = await page.evaluate(ids => {
    const missing = ids.filter(id => !document.getElementById(id));
    const found = ids.filter(id => document.getElementById(id));
    return { missing, elements: found.map(id => {
      const element = document.getElementById(id);
      return { id, tag: element.tagName.toLowerCase(), classes: [...element.classList] };
    }), ordered: [...document.querySelectorAll('[id]')].map(el => el.id).filter(id => ids.includes(id)) };
  }, baseline.elements.map(item => item.id));
  expect(actual.missing).toEqual([]);
  expect(actual.ordered).toEqual(baseline.elements.map(item => item.id));
  for (let i = 0; i < baseline.elements.length; i++) {
    expect.soft(actual.elements[i].tag, baseline.elements[i].id).toBe(baseline.elements[i].tag);
    for (const cls of baseline.elements[i].classes)
      expect.soft(actual.elements[i].classes, baseline.elements[i].id).toContain(cls);
  }
});
