// Bake 3× catalog thumbnails from the real GLBs. Run with a local Vite server; no extra UI WebGL contexts.
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { RIM_MODEL_DIR, WHEEL_RIMS } from '../../src/wheel-rim-catalog.ts';

const output = new URL('../../public/feature-assets/wheel-rims/', import.meta.url);
await mkdir(output, { recursive: true });
const url = new URL('/__wheel-rim-thumbs', process.env.VITE_URL ?? 'http://localhost:5173');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  await page.route(url.href, route => route.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><title>Wheel Rim thumbnails</title>' }));
  await page.goto(url.href);
  const encoded = await page.evaluate(async ({ files, dir }) => {
    const { renderWheelRimThumbs } = await import('/scripts/assets/wheel-rim-thumbnail-scene.js');
    return renderWheelRimThumbs({ files, dir });
  }, { files: WHEEL_RIMS.map(rim => rim.file), dir: RIM_MODEL_DIR });
  for (const [i, rim] of WHEEL_RIMS.entries()) {
    await writeFile(new URL(rim.file + '.webp', output), Buffer.from(encoded[i], 'base64'));
  }
} finally { await browser.close(); }
