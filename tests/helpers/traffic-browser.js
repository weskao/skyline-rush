import { clickLobbyOption } from './home-lobby.js';
import { expect } from '@playwright/test';
import { ciTimeout } from './ci.js';

export const CLASSIC_IDS = ['coast', 'neon', 'canyon', 'aurora', 'spiral', 'taipei', 'tokyo', 'alpine', 'coastal', 'cosmic'];

/** Start a High-tier race on `trackId` (a classic id or a course id) and pause it. Needs the gameplay fixture. */
export async function pausedRace(page, gameplayURL, trackId, { snapshot = false } = {}) {
  await page.evaluate(ids => {
    for (const [key, value] of [['guide-seen', '1'], ['tutorial-completed', '1'], ['music', 'off'], ['sound', 'off']]) localStorage.setItem(`skyline-rush-${key}`, value);
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(ids));
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'high', preset: 'cinematic', enabled: true }));
  }, CLASSIC_IDS);
  await page.goto(gameplayURL);
  for (let i = 0; i < 3 && await page.locator('dialog[open]').count(); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(400); }
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await clickLobbyOption(page, `[data-track="${trackId}"], [data-upcoming-track="${trackId}"]`);
  await expect(page.locator('#start-button')).toBeEnabled();
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(30000) });
  await page.locator('#pause-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'paused');
  if (!snapshot) expect(await cameraSettled(page), 'the paused chase camera comes to rest').toBe(true);
}

// Pause freezes the race, not the chase camera: it keeps easing to its rig (about 1.6 s at 60 fps) and moves the frustum.
// A draw count read meanwhile gains or loses meshes at the frustum edge: a rival's wheel rim made Neon traffic 22, not 21.
const cameraSettled = page => page.evaluate(async () => {
  const { camera } = window.gameScene, pose = () => [...camera.matrixWorld.elements, ...camera.projectionMatrix.elements];
  for (let frame = 0, last = pose(); frame < 600; frame++) {
    await new Promise(requestAnimationFrame);
    const now = pose();
    if (now.every((value, i) => Math.abs(value - last[i]) < 1e-6)) return true;
    last = now;
  }
  return false;
});

// Paused race time keeps `shown` cars in the draw window, with the others out of view.
// Graph courses seat traffic on their own edges, at the poses the race assigned.
export const place = (page, shown, count, { snapshot = false } = {}) => page.evaluate(([shown, count, snapshot]) => {
  const { player, traffic, course } = window.gameplay.race;
  while (traffic.length < count) traffic.push({ ...traffic[traffic.length % 5] });
  if (!course) traffic.forEach((car, i) => { car.distance = player.distance + (i < shown ? 30 + i * 840 / traffic.length : 5000); });
  if (snapshot) {
    // Snap the real chase rig and read an actual synchronous draw, not stale on-demand counters.
    if (!window.gameplay.drawPausedSnapshot()) throw new Error('Paused traffic snapshot did not draw');
    return window.gameScene.renderer.info.render.calls;
  }
  return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(window.gameScene.renderer.info.render.calls))));
}, [shown, count, snapshot]);
