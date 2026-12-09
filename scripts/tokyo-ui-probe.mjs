// Tokyo Afterdark in the real app at three viewports: HUD DOM writes per racing frame, overlapping HUD blocks, the
// longest frame from Start to 3 s into the race, and shader programs at the first racing frame against 10 s later.
// Frame intervals are headless Chrome rAF on a shared host, not device pacing. Run: node scripts/tokyo-ui-probe.mjs [quality=high]
import { createServer } from 'vite';
import { chromium } from '@playwright/test';
import { clickLobbyOption } from '../tests/helpers/home-lobby.js';

const quality = process.argv[2] ?? 'high';
const VIEWS = [['desktop 1280x720', 1280, 720, false], ['phone portrait 390x844', 390, 844, true], ['phone landscape 844x390', 844, 390, true]];
const HUD = ['.brand', '.route-heading', '.toolbar', '.aero-tools', '.airflow-hud', '.race-progress', '.progress-bar', '.mode-indicator',
  '.position-stat', '.speedometer', '.flight-telemetry', '#nitro-status', '.event-callout', '.leaderboard', '.race-route-map',
  '.impact-report', '#touch-controls [data-control]']; // the blocks tests/race-hud-overlap-browser.spec.js keeps apart

const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0 } });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  console.log(`| View (${quality}) | longest frame Start→GO ms | longest frame first 3 s ms | programs at GO → +10 s | HUD writes / frame (300 frames) | written nodes | overlapping HUD pairs |`);
  console.log('| --- | ---: | ---: | --- | ---: | --- | --- |');
  for (const [label, width, height, touch] of VIEWS) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: touch ? 3 : 1, hasTouch: touch, isMobile: touch, locale: 'en-US' });
    await context.addInitScript(level => {
      sessionStorage.setItem('skyline-rush-startup-skip', '1');
      localStorage.setItem('skyline-rush-guide-seen', '1');
      localStorage.setItem('skyline-rush-whats-new-seen-v1', '999.0.0');
      localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['coast', 'tokyo']));
      localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: level, preset: 'cinematic' }));
    }, quality);
    await context.route(route => route.pathname === '/src/world.js', async route => {
      const response = await route.fetch(), source = await response.text(), anchor = 'scene.add(player);';
      if (source.split(anchor).length !== 2) throw new Error('Missing probe hook in world.js');
      await route.fulfill({ response, body: source.replace(anchor, anchor + ' window.gameScene = { renderer };') });
    });
    const page = await context.newPage();
    await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.body.dataset.phase === 'ready', null, { timeout: 120000 });
    if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
    await clickLobbyOption(page, '[data-track="tokyo"]');
    await page.evaluate(() => {
      const probe = window.uiProbe = { toGo: 0, early: 0, programsAtGo: 0, raced: 0, writes: 0, nodes: {}, frames: 0 };
      let last = performance.now(), started = 0;
      const observer = new MutationObserver(records => {
        if (!probe.counting) return;
        for (const record of records) {
          const node = record.target.nodeType === 1 ? record.target : record.target.parentElement;
          const named = node?.closest?.('[id],[class]'); // SVG nodes have no string className; unnamed ones report their nearest named ancestor
          const name = (named?.id ? '#' + named.id : '.' + (named?.getAttribute('class') ?? '').split(' ')[0]) + (named === node ? '' : ` ${node?.localName}`) + (record.attributeName ? `[${record.attributeName}]` : '');
          probe.writes++; probe.nodes[name] = (probe.nodes[name] ?? 0) + 1;
        }
      });
      observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
      const tick = now => {
        const interval = now - last; last = now;
        if (document.body.dataset.phase !== 'racing') probe.toGo = Math.max(probe.toGo, interval);
        else {
          if (!started) { started = now; probe.programsAtGo = window.gameScene.renderer.info.programs.length; }
          else if (now - started < 3000) probe.early = Math.max(probe.early, interval);
          probe.raced = now - started;
          probe.counting = probe.raced > 4000 && probe.frames < 300;
          if (probe.counting) probe.frames++;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await page.locator('#start-button').click();
    await page.waitForFunction(() => window.uiProbe.raced > 10000, null, { timeout: 180000 });
    const result = await page.evaluate(hud => {
      const shown = element => {
        for (let node = element; node && node !== document.body; node = node.parentElement) {
          const style = getComputedStyle(node);
          if (node.hidden || style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
        }
        const rect = element.getBoundingClientRect(); return rect.width > 0 && rect.height > 0;
      };
      const blocks = hud.flatMap(selector => [...document.querySelectorAll(selector)].filter(shown).map(element => ({ selector, element, rect: element.getBoundingClientRect() })));
      const pairs = [];
      for (let i = 0; i < blocks.length; i++) for (let j = i + 1; j < blocks.length; j++) {
        const a = blocks[i], b = blocks[j];
        if (a.element.contains(b.element) || b.element.contains(a.element)) continue;
        if (a.rect.left < b.rect.right && b.rect.left < a.rect.right && a.rect.top < b.rect.bottom && b.rect.top < a.rect.bottom) pairs.push(`${a.selector} × ${b.selector}`);
      }
      return { ...window.uiProbe, programsLater: window.gameScene.renderer.info.programs.length, pairs };
    }, HUD);
    const top = Object.entries(result.nodes).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, n]) => `${name} ${n}`).join(', ');
    console.log(`| ${label} | ${result.toGo.toFixed(1)} | ${result.early.toFixed(1)} | ${result.programsAtGo} → ${result.programsLater} | ${(result.writes / Math.max(1, result.frames)).toFixed(2)} | ${top} | ${result.pairs.join('; ') || 'none'} |`);
    await context.close();
  }
} finally { await browser.close(); await server.close(); }
