import { test, expect } from '@playwright/test';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';

test('Aurora slate has weathered furrows without changing silhouette, snow or draw budget', async ({ page }) => {
  const fixture = 'tests/fixtures/aurora-shelf-weathering.html';
  const server = await createServer({
    root: fileURLToPath(new URL('../', import.meta.url)),
    optimizeDeps: { entries: [fixture] },
    server: { host: '127.0.0.1', port: 0, hmr: false },
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && message.text().includes('THREE.')) errors.push(message.text());
  });
  try {
    await server.listen();
    await page.goto(server.resolvedUrls.local[0] + fixture);
    await page.waitForFunction(() => typeof window.compareShelf === 'function');
    for (const quality of ['low', 'medium', 'high', 'low']) {
      const shot = await page.evaluate(tier => window.compareShelf(tier, 2520), quality);
      expect(shot.retained).toBeGreaterThan(500);
      expect(shot.silhouetteChanges).toBe(0);
      expect(shot.rendered).toEqual(shot.original);
      if (quality === 'low') expect(shot.colorsChanged).toBe(0);
      else {
        expect(shot.changedRock).toBeGreaterThan(120);
        expect(shot.changedSnow).toBeLessThan(shot.changedRock / 20);
      }
    }
    const stationed = await page.evaluate(() => {
      const first = window.compareShelf('high', 2520).after;
      window.compareShelf('high', 4780);
      return first === window.compareShelf('high', 2520).after;
    });
    expect(stationed, 'rock seams remain anchored after recycling the instances').toBe(true);
    expect(errors).toEqual([]);
  } finally { await server.close(); }
});
