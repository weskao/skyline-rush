// Capture one clip per language (the stage draws the car's name) from the same real acquisition stage as the Vantaire GT premiere.
// node scripts/record-whats-new-vehicles.mjs [--car riftfin-t2|cyan-widebody-gt|solar-vortex-gt] [--shape desktop|mobile] [--executable /path/to/chromium]
// The capture fixture is never bundled. It only opens the shared presentation, without granting a vehicle or writing progression.
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { CAR_REVEAL_MS, CAR_REVEAL_CUE_SECONDS } from '../src/acquisition-car-camera.ts';

const { values: options } = parseArgs({ options: {
  car: { type: 'string' }, shape: { type: 'string' }, executable: { type: 'string' },
} });
const cars = {
  'riftfin-t2': 'Riftfin T2',
  'cyan-widebody-gt': 'Cyan Widebody GT',
  'solar-vortex-gt': 'Solar Vortex GT',
};
const shapes = { desktop: { width: 960, height: 600 }, mobile: { width: 390, height: 844 } };
if (options.car && !Object.hasOwn(cars, options.car)) throw new Error('Unknown showcase vehicle: ' + options.car);
if (options.shape && !Object.hasOwn(shapes, options.shape)) throw new Error('Unknown showcase shape: ' + options.shape);

const root = fileURLToPath(new URL('../', import.meta.url));
const FPS = 30, MAX_BYTES = 4 * 1024 * 1024;
const locales = ['en', 'zh-TW'];
const expectedShots = Object.keys(CAR_REVEAL_CUE_SECONDS).map(cue => cue.replace('acquisition-car-', ''));
process.env.GARAGE_VFX_RELEASE_MODE = 'coming-soon';
const server = await createServer({ root, optimizeDeps: { entries: ['tests/fixtures/acquisition-reveal.html'] },
  server: { host: '127.0.0.1', port: 0, watch: null, hmr: false }, logLevel: 'error' });

async function record(browser, car, shape, viewport, locale) {
  const parent = await mkdtemp(join(tmpdir(), 'skyline-announcement-vehicle-'));
  let context;
  try {
    context = await browser.newContext({ viewport, locale: locale === 'en' ? 'en-US' : locale, deviceScaleFactor: 2,
      hasTouch: shape === 'mobile', isMobile: shape === 'mobile', reducedMotion: 'no-preference' });
    const page = await context.newPage();
    await page.clock.install({ time: 0 });
    const url = new URL('tests/fixtures/acquisition-reveal.html', server.resolvedUrls.local[0]);
    url.searchParams.set('car', car);
    url.searchParams.set('lang', locale);
    await page.goto(url.href);
    await page.evaluate(() => { document.body.dataset.vfxQuality = 'high'; });
    // Only the real stage is recorded. Do not show the test fixture's reward badge or buttons.
    const hero = page.locator('[data-car-showcase="' + car + '"]');
    const stage = hero.locator('[data-cinematic]');
    const model = page.waitForResponse(response =>
      new URL(response.url()).pathname.endsWith('/models/cars/' + car + '/' + car + '.glb'));
    await page.clock.pauseAt(await page.evaluate(() => Math.ceil((Date.now() + 100) / 1000) * 1000));
    await page.locator('#opener').click();
    const response = await model;
    if (!response.ok()) throw new Error('Vehicle GLB returned HTTP ' + response.status() + ': ' + car);
    const heading = (await hero.locator('#acquisition-name').textContent())?.trim();
    if (locale === 'en' && heading !== cars[car]) throw new Error('Wrong showcase vehicle: ' + heading);
    // The first draw can run in the same task as the model's decode. Clock stays paused while that real work settles.
    for (let i = 0; await stage.getAttribute('data-cinematic') === 'loading'; i++) {
      if (i >= 300) throw new Error('Showcase WebGL did not initialize: ' + car);
      await new Promise(resolve => setTimeout(resolve, 50));
      await page.clock.runFor(1);
    }
    if (await stage.getAttribute('data-cinematic') !== 'playing') throw new Error('Expected a moving 3D stage: ' + car);
    const canvas = stage.locator('canvas');
    const box = await canvas.boundingBox();
    if (!box) throw new Error('Missing 3D stage canvas');
    const shots = new Set();
    const frames = Math.ceil((CAR_REVEAL_MS + 300) / 1000 * FPS);
    const pathFor = index => join(parent, String(index).padStart(5, '0') + '.png');
    for (let index = 0; index < frames; index++) {
      shots.add(await stage.getAttribute('data-shot'));
      await page.screenshot({ path: pathFor(index), clip: box, animations: 'allow' });
      await page.clock.runFor(1000 / FPS);
    }
    if ([...shots].join(',') !== expectedShots.join(',') || await stage.getAttribute('data-cinematic') !== 'still') {
      throw new Error('Incomplete showcase: ' + [...shots].join(','));
    }
    const prefix = join(parent, car + '.' + shape + '.' + locale);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(parent, '%05d.png'),
      '-an', '-vf', 'crop=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart', prefix + '.mp4']);
    const bytes = (await stat(prefix + '.mp4')).size;
    if (bytes > MAX_BYTES) throw new Error('Showcase is ' + bytes + ' bytes; shorten the hold instead of lowering quality');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', pathFor(frames - 1), '-frames:v', '1', '-q:v', '2', prefix + '.jpg']);
    const destination = join(root, 'public', 'whats-new', car);
    await mkdir(destination, { recursive: true });
    execFileSync('cp', [prefix + '.mp4', prefix + '.jpg', destination]);
    console.log(car + ' ' + shape + ' ' + locale + ': ' + frames + ' frames, ' + bytes + ' bytes; ' + [...shots].join(' / '));
  } finally {
    await context?.close();
    await rm(parent, { recursive: true, force: true });
  }
}
let browser;
try {
  await server.listen();
  browser = await chromium.launch({
    ...(options.executable ? { executablePath: options.executable } : { channel: 'chrome' }),
    args: ['--enable-unsafe-swiftshader', ...(process.platform === 'linux' ? ['--use-angle=swiftshader'] : [])],
  });
  for (const car of options.car ? [options.car] : Object.keys(cars)) {
    for (const shape of options.shape ? [options.shape] : Object.keys(shapes)) {
      for (const locale of locales) await record(browser, car, shape, shapes[shape], locale);
    }
  }
} finally {
  await browser?.close();
  await server.close();
}
