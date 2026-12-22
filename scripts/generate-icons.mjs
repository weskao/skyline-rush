// Run after editing public/icons/app-icon.svg: node scripts/generate-icons.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const directory = new URL('../public/icons/', import.meta.url);
// macOS draws the icon as is, so it carries Apple's margin: an 824 px shape on a 1024 px canvas.
const macMargin = ['viewBox="0 0 1024 1024"', 'viewBox="-124 -124 1272 1272"'];
const ICNS = [['ic11', 32], ['ic12', 64], ['ic07', 128], ['ic08', 256], ['ic13', 256], ['ic09', 512], ['ic14', 512], ['ic10', 1024]];
const svg = await readFile(new URL('app-icon.svg', directory), 'utf8');
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  const render = async (source, size) => Buffer.from(await page.evaluate(async ({ source, size }) => {
    const image = new Image();
    image.src = `data:image/svg+xml;base64,${btoa(source)}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    canvas.getContext('2d').drawImage(image, 0, 0, size, size);
    return canvas.toDataURL('image/png').split(',')[1];
  }, { source, size }), 'base64');
  for (const [name, size, systemMask] of [
    ['favicon-32', 32, false], ['apple-touch-icon', 180, true],
    ['icon-192', 192, false], ['icon-512', 512, false], ['icon-maskable-512', 512, true],
  ]) {
    // iOS and Android need an opaque full-bleed image before applying their own corner mask.
    const source = systemMask ? svg.replace('rx="224"', 'rx="0"') : svg;
    await writeFile(new URL(`${name}.png`, directory), await render(source, size));
    console.log(`${name}.png (${size}x${size})`);
  }
  // An .icns file is PNGs behind 8-byte headers: a type code, then the length with the header.
  const chunk = (type, data) => {
    const header = Buffer.alloc(8, type, 'latin1');
    header.writeUInt32BE(data.length + 8, 4);
    return Buffer.concat([header, data]);
  };
  const images = [];
  for (const [type, size] of ICNS) images.push(chunk(type, await render(svg.replace(...macMargin), size)));
  await writeFile(new URL('../desktop/icon.icns', import.meta.url), chunk('icns', Buffer.concat(images)));
  console.log('desktop/icon.icns');
} finally {
  await browser.close();
}
