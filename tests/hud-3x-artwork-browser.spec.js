import { openSettingsSection } from './helpers/settings-browser.js';
import { test, expect } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { clickLobbyOption } from './helpers/home-lobby.js';
test('Display settings have no source-art gallery on portrait, landscape or desktop', async ({ page }) => {
  test.setTimeout(ciTimeout(90000));
  for (const viewport of [{width:390,height:844}, {width:844,height:390}, {width:1440,height:900}]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await openSettingsSection(page, 'display');
    await expect(page.locator('#settings-display')).toBeVisible();
    await expect(page.locator('#hud-3x-source-gallery')).toHaveCount(0);
    await expect(page.locator('#replay-cinematic-opening')).toBeVisible();
    await expect(page.locator('#touch-controls')).toBeHidden();
  }
});

test('existing NITRO HUD artwork renders over the real meter without changing BOOST controls', async ({ page }) => {
  await page.goto('/');
  const icon = page.locator('.nitro-hud [data-wave3-hud-art="hud-nitro"]');
  await expect(icon).toHaveAttribute('src', /mobile-controls-hud\/raster\/hud-nitro@3x\.webp$/);
  await expect(icon).toHaveJSProperty('naturalWidth', 216);
  await expect(page.locator('#nitro-meter')).toHaveAttribute('aria-valuemax', '3');
  // The settings preview also uses .touch-boost; verify the playable control separately.
  await expect(page.locator('#touch-controls button.touch-boost > [data-art-icon="boost"] img')).toHaveCount(1);
  await expect(page.locator('#controls-panel .controls-preview-keys .touch-boost > svg')).toHaveCount(1);
  await expect(page.locator('#touch-controls button.touch-boost')).toHaveAttribute('data-control', 'boost');
});

test('if the NITRO source fails the engine meter and translated state remain usable', async ({ page }) => {
  await page.route('**/mobile-controls-hud/raster/hud-nitro@3x.webp', route => route.abort());
  await page.goto('/');
  await expect(page.locator('.nitro-hud [data-wave3-hud-art="hud-nitro"]')).toHaveCount(0);
  await expect(page.locator('#nitro-status')).not.toBeEmpty();
  await expect(page.locator('#nitro-meter')).toHaveAttribute('role', 'meter');
});

test.describe('touch sprint artwork', () => {
  test.use({ hasTouch: true, isMobile: true });

  test('the thumb cluster shares one bezel and sprint flames burn beyond NITRO and BOOST', async ({ page }) => {
    test.setTimeout(ciTimeout(90000));
    await page.addInitScript(() => localStorage.setItem('skyline-rush-auto', 'off')); // AUTO on hides GAS, whose bezel and stacking this checks
    await page.goto('/');
    if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
    await clickLobbyOption(page, 'button[data-race-mode="free"]', 'tap');
    await page.locator('#start-button').tap();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
    const touch = page.locator('#touch-controls');
    await expect(touch).toBeVisible();
    const boost = touch.locator('.touch-boost');
    await expect(boost).toHaveAttribute('data-boost-state', 'ready');
    await expect(boost).toHaveAttribute('data-flame', 'on');
    const rim = button => button.evaluate(element => getComputedStyle(element).getPropertyValue('--rim').trim());
    // Ready rim = color-mix(--boost #ff7f3f, white 15%) (style.css tokens).
    await expect.poll(() => rim(boost)).toBe('color(srgb 1 0.573333 0.36)');

    // The live BOOST embers step through the 16-frame strip.
    const strip = await boost.evaluate(async element => {
      const style = getComputedStyle(element.querySelector('.sprint-ready-effect'), '::before');
      const image = new Image();
      image.src = (style.maskImage || style.webkitMaskImage).slice(5, -2);
      await image.decode();
      const first = style.maskPosition || style.webkitMaskPosition;
      await new Promise(resolve => setTimeout(resolve, 250));
      return { width: image.naturalWidth, height: image.naturalHeight, moved: (style.maskPosition || style.webkitMaskPosition) !== first };
    });
    expect(strip).toEqual({ width: 4608, height: 384, moved: true });

    // Sustained flame size per state, read from unmanaged copies so the HUD loop cannot rewrite them.
    const flames = await touch.evaluate(root => {
      const read = (selector, attribute, state, held = false) => {
        const copy = root.querySelector(selector).cloneNode(true);
        copy.setAttribute(attribute, state);
        copy.classList.toggle('is-held', held);
        root.querySelector('.touch-actions').append(copy);
        const result = {
          rest: Number(getComputedStyle(copy).getPropertyValue('--flame-rest') || 0),
          burning: getComputedStyle(copy.querySelector('.sprint-ready-effect'), '::before').animationName !== 'none',
        };
        copy.remove();
        return result;
      };
      return {
        nitroCharging: read('.touch-nitro', 'data-nitro-state', 'charging'),
        nitroHeldCharging: read('.touch-nitro', 'data-nitro-state', 'charging', true),
        boostEmpty: read('.touch-boost', 'data-boost-state', 'charging'),
        nitroReady: read('.touch-nitro', 'data-nitro-state', 'ready'),
        nitroActive: read('.touch-nitro', 'data-nitro-state', 'active'),
        boostReady: read('.touch-boost', 'data-boost-state', 'ready'),
        boostActive: read('.touch-boost', 'data-boost-state', 'active'),
        boostHeldEmpty: read('.touch-boost', 'data-boost-state', 'charging', true),
        gasRim: (() => {
          // Auto-throttle holds GAS, so read the resting green from an unheld copy.
          const copy = root.querySelector('.touch-gas').cloneNode(true);
          copy.classList.remove('is-held');
          root.querySelector('.touch-pedals').append(copy);
          const value = getComputedStyle(copy).getPropertyValue('--rim').trim();
          copy.remove();
          return value;
        })(),
      };
    });
    expect(flames.gasRim).toBe('rgb(111, 224, 160)');
    // Not pressed: both burn one idle flame at their own size, charging or ready. Pressed without effect: none.
    expect(flames.nitroCharging).toEqual({ rest: .55, burning: true });
    expect(flames.boostEmpty).toEqual({ rest: .3, burning: true });
    expect(flames.nitroHeldCharging).toEqual({ rest: 0, burning: false });
    expect(flames.boostHeldEmpty).toEqual({ rest: 0, burning: false });
    expect(flames.nitroReady).toEqual({ rest: .55, burning: true });
    expect(flames.boostReady).toEqual({ rest: .3, burning: true });
    expect(flames.nitroActive).toEqual({ rest: 1, burning: true });
    expect(flames.boostActive).toEqual({ rest: 1, burning: true });

    for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 568, height: 320 }]) {
      await page.setViewportSize(viewport);
      for (const action of ['nitro', 'boost', 'fly', 'throttle']) {
        const button = touch.locator(`[data-control="${action}"]`);
        const sprint = action === 'nitro' || action === 'boost';
        if (action === 'throttle') {
          await expect(button.locator('svg').first()).toHaveAttribute('viewBox', '0 0 24 24');
        } else {
          const art = button.locator(`[data-art-icon="${action}"] img`);
          await expect(art).toHaveAttribute('data-loaded', 'true');
          await expect(art).toBeVisible();
          await expect(art).toHaveJSProperty('naturalWidth', 66);
          await expect(art).toHaveJSProperty('naturalHeight', 66);
        }
        await expect(button).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        const bezel = await button.evaluate(element => {
          const style = getComputedStyle(element, '::before');
          return [style.top, style.right, style.bottom, style.left];
        });
        expect(bezel).toEqual(['-1px', '-1px', '-1px', '-1px']);
        const box = await button.boundingBox();
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
        const cornerHitsButton = await button.evaluate(element => {
          const rect = element.getBoundingClientRect();
          return element.contains(document.elementFromPoint(rect.left + 2, rect.top + 2));
        });
        expect(cornerHitsButton).toBe(true);
        if (!sprint) continue;
        // NITRO also carries the AUTO flank flames: every copy stays untouchable and unclipped.
        for (const effect of await button.locator('.sprint-ready-effect').all()) {
          await expect(effect).toHaveCSS('pointer-events', 'none');
          await expect(effect).toHaveCSS('clip-path', 'none');
        }
        const flame = await button.evaluate(element => {
          const rect = element.getBoundingClientRect();
          const fire = element.querySelector('.sprint-ready-effect').getBoundingClientRect();
          const neighbors = [...element.closest('#touch-controls').querySelectorAll('.touch-actions button, .touch-pedals button')]
            .filter(neighbor => neighbor !== element);
          return {
            height: rect.height,
            outsets: { top: rect.top - fire.top, right: fire.right - rect.right, bottom: fire.bottom - rect.bottom, left: rect.left - fire.left },
            inViewport: fire.left >= 0 && fire.top >= 0 && fire.right <= innerWidth && fire.bottom <= innerHeight,
            // Where the fire reaches a neighbour, a touch at the middle of the shared area must land on that neighbour.
            stolenTouches: neighbors.filter(neighbor => {
              const box = neighbor.getBoundingClientRect();
              const left = Math.max(fire.left, box.left), right = Math.min(fire.right, box.right);
              const top = Math.max(fire.top, box.top), bottom = Math.min(fire.bottom, box.bottom);
              return left < right && top < bottom && !neighbor.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2));
            }).length,
          };
        });
        expect(flame.outsets.top).toBeGreaterThanOrEqual(flame.height * .4);
        expect(flame.outsets.left).toBeGreaterThanOrEqual(8);
        expect(flame.outsets.right).toBeGreaterThanOrEqual(8);
        expect(flame.outsets.bottom).toBeGreaterThan(0);
        expect(flame.inViewport).toBe(true);
        expect(flame.stolenTouches).toBe(0);
      }
      // A flame passes behind its neighbours: BOOST under NITRO, both under FLY and GAS.
      const stacking = await touch.evaluate(root => ['boost', 'nitro', 'fly', 'throttle']
        .map(action => getComputedStyle(root.querySelector(`[data-control="${action}"]`)).zIndex));
      expect(stacking).toEqual(['0', '1', '2', '2']);
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const effect of await touch.locator('.sprint-ready-effect').all()) {
      await expect(effect).toHaveCSS('display', 'none');
    }
    await expect(page.locator('#error-message')).toBeHidden();
  });
});
