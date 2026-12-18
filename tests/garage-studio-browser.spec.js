import { test, expect, gotoHome, openGarage, settled } from './helpers/test.js';
import { openGarageSection, openViewOptions } from './helpers/garage-browser.js';
import { selectLocale } from './helpers/locale-browser.js';
import { chooseGarageAngle } from './helpers/garage-angle.js';

test('phone Studio entry text and shine stay inside the button in both locales', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  for (const locale of ['en', 'zh-TW']) {
    await selectLocale(page, locale);
    await page.locator('#garage-button').click();
    const entry = page.locator('#garage-studio-open');
    await expect(entry).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    for (const time of [0, 240, 440, 600, 1200]) {
      const size = await entry.evaluate((el, time) => {
        for (const animation of el.getAnimations({ subtree: true })) { animation.pause(); animation.currentTime = time; }
        return { width: el.clientWidth, content: el.scrollWidth };
      }, time);
      expect(size.content, `${locale} shine at ${time} ms`).toBeLessThanOrEqual(size.width + 1);
    }
    await entry.click();
    await expect(page.locator('#garage-screen')).toHaveAttribute('data-page', 'studio');
    await page.locator('#garage-close').click();
  }
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 844, height: 390 }, { width: 320, height: 740 }]) {
  test(`scenario 1 — Full-screen entry stays within safe viewport ${viewport.width}×${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await openGarage(page);
    await expect(page.locator('#garage-screen')).toHaveAttribute('data-page', 'home');
    // The BEFORE capture is the actual legacy Garage Home WebGL, never a generated mockup.
    const before = await page.locator('#garage-preview #world').screenshot();
    await test.info().attach(`garage-before-home-${viewport.width}x${viewport.height}.png`, { body: before, contentType: 'image/png' });
    await page.locator('#garage-studio-open').click();
    await expect(page.locator('#garage-screen')).toHaveAttribute('data-page', 'studio');
    await expect(page.locator('#garage-preview #world')).toBeVisible();
    const box = await page.locator('#garage-screen').boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(viewport.width - 2);
    expect(box.height).toBeGreaterThanOrEqual(viewport.height - 2);
    await expect(page.locator('#garage-close')).toBeInViewport();
    const preview = page.locator('#garage-preview');
    await expect(preview).toHaveAttribute('data-car-in-frame', 'true');
    const bounds = JSON.parse((await preview.getAttribute('data-car-bounds')) ?? '{}');
    expect(bounds.maxX).toBeLessThan(0.94);
    expect(bounds.minX).toBeGreaterThan(-0.94);
    const shot = await page.locator('#garage-preview #world').screenshot();
    await test.info().attach(`garage-real-webgl-${viewport.width}x${viewport.height}`, { body: shot, contentType: 'image/png' });
    // The AFTER capture includes the real Vue controls so reviewers can compare against the GPT concept layouts.
    const fullStudio = await page.screenshot();
    await test.info().attach(`garage-after-studio-${viewport.width}x${viewport.height}.png`, { body: fullStudio, contentType: 'image/png' });
    const drawCalls = Number(await preview.getAttribute('data-draw-calls'));
    const triangles = Number(await preview.getAttribute('data-triangles'));
    expect(drawCalls).toBeGreaterThan(0);
    expect(triangles).toBeGreaterThan(0);
  });
}

test('scenario 2 — Orbit works with accessible camera buttons and drag', async ({ page }) => {
  await page.goto('/');
  await page.locator('#garage-button').click();
  await page.locator('#garage-studio-open').click();
  await chooseGarageAngle(page, 'top');
  await openViewOptions(page);
  await page.locator('#garage-reset').click();
  await expect(page.locator('#garage-auto-rotate')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#garage-auto-rotate').click();
  await expect(page.locator('#garage-auto-rotate')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#garage-preview').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#garage-auto-rotate')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#garage-zoom-in').click();
  await expect(page.locator('#garage-preview')).toHaveAttribute('data-camera-zoom', '0.850');
  await page.locator('#garage-zoom-out').click();
  await expect(page.locator('#garage-preview')).toHaveAttribute('data-camera-zoom', '0.977');
  await page.locator('#garage-preview').hover();
  await page.mouse.wheel(0, 100);
  await expect(page.locator('#garage-preview')).toHaveAttribute('data-camera-zoom', '1.080');
});

test('Studio drag preserves the selected orbit mode when released', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', enabled: false })));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await openGarage(page);
  await page.locator('#garage-studio-open').click();
  const preview = page.locator('#garage-preview');
  const orbit = page.locator('#garage-auto-rotate');
  const box = await preview.boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  for (const view of ['preset', 'keyboard', 'orbit']) {
    if (view === 'preset') await chooseGarageAngle(page, 'side');
    else {
      await openViewOptions(page);
      await page.locator('#garage-reset').click();
      if (view === 'keyboard') await preview.press('ArrowLeft');
      else await orbit.click();
    }
    const autoRotate = String(view === 'orbit');
    await expect(orbit).toHaveAttribute('aria-pressed', autoRotate);
    const yaw = await preview.getAttribute('data-camera-yaw');
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 50, y - 15);
    await expect(preview).not.toHaveAttribute('data-camera-yaw', yaw);
    await expect(orbit).toHaveAttribute('aria-pressed', 'false');
    const adjustedYaw = await preview.getAttribute('data-camera-yaw');
    await page.mouse.up();
    await expect(orbit).toHaveAttribute('aria-pressed', autoRotate);
    await expect(preview).toHaveAttribute('data-camera-yaw', adjustedYaw);
  }
});

for (const size of [{ width: 320, height: 740 }, { width: 667, height: 375 }, { width: 568, height: 320 }, { width: 568, height: 341 }]) {
  test(`Studio exposes the primary camera controls without scrolling at ${size.width}×${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.addInitScript(locale => {
      localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', enabled: false }));
      localStorage.setItem('skyline-rush-locale', locale);
    }, size.width === 320 ? 'zh-TW' : 'en');
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await openGarage(page);
    await page.locator('#garage-studio-open').click();
    const primary = ['garage-zoom-in', 'garage-zoom-out', 'garage-angle-prev', 'garage-angle-next', 'garage-pose-ground', 'garage-pose-flight'];
    for (const control of primary) await expect(page.locator('#' + control)).toBeInViewport({ ratio: .99 });
    // The short Studio can scroll its expanded secondary drawer beneath the closed primary row without covering the preview.
    await openViewOptions(page);
    for (const control of [...primary, 'garage-auto-rotate', 'garage-reset', 'garage-wing']) {
      const button = page.locator('#' + control);
      await button.scrollIntoViewIfNeeded();
      await expect(button).toBeInViewport({ ratio: .99 });
      const box = await button.boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      await expect.poll(() => button.evaluate(element => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return element.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      }), { message: control + ' is not covered by the toolbar or tab dock' }).toBe(true);
    }
    await page.locator('#garage-pose-flight').click();
    await openViewOptions(page);
    await page.locator('#garage-wing').click();
    await page.locator('#garage-auto-rotate').click();
    await page.locator('#garage-zoom-in').click();
    await chooseGarageAngle(page, 'side');
    const preview = page.locator('#garage-preview');
    await expect(preview).toHaveAttribute('data-camera-zoom', '0.850');
    await expect(page.locator('#garage-angle-name')).toHaveAttribute('data-angle', 'side');
    await openViewOptions(page);
    await page.locator('#garage-reset').click();
    await expect(page.locator('#garage-auto-rotate')).toHaveAttribute('aria-pressed', 'false');
    await expect(preview).toHaveAttribute('data-camera-zoom', '1.000');
    await expect(preview).toHaveAttribute('data-garage-mode', 'flight');
    await expect(preview).toHaveAttribute('data-garage-wing', 'true');
    await expect(preview).toHaveAttribute('data-car-in-frame', 'true');
  });
}

for (const { width, height } of [{ width: 844, height: 390 }, { width: 756, height: 265 }, { width: 667, height: 375 }]) {
  for (const locale of ['en', 'zh-TW']) {
    test.describe(`Studio landscape tabs ${width}×${height} ${locale}`, () => {
      test.use({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

      test('full labels fit their angled faces and controls receive touch', async ({ page }) => {
        await page.addInitScript(value => localStorage.setItem('skyline-rush-locale', value), locale);
        await gotoHome(page);
        await expect(page.locator('html')).toHaveAttribute('lang', locale === 'en' ? /^en(?:-|$)/ : locale);
        await openGarage(page, 'tap');
        await page.locator('#garage-studio-open').tap();
        const garage = page.locator('#garage-screen');
        const tabs = garage.locator('#garage-portrait-nav .garage-section-nav');
        await expect(garage.locator('#garage-preview')).toHaveAttribute('data-car-in-frame', 'true');
        await page.evaluate(() => document.fonts.ready);
        await settled(tabs);

        const faces = await tabs.locator('button:visible').evaluateAll(buttons => buttons.map(button => {
          const face = button.getBoundingClientRect();
          const label = button.querySelector('.garage-section-label');
          const range = document.createRange();
          range.selectNodeContents(label);
          const lines = [...range.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0);
          const paint = getComputedStyle(button, '::after');
          const slant = Number(paint.clipPath.match(/^polygon\(([\d.]+)px/)?.[1] ?? 0);
          const rim = parseFloat(paint.top) || 0;
          const innerHeight = Math.max(1, face.height - 2 * rim);
          // Measure against the sloped painted sides, not the rectangular hitbox.
          const clearance = Math.min(...lines.map(rect => Math.min(
            rect.left - face.left - rim - slant * (face.bottom - rim - rect.top) / innerHeight,
            face.right - rim - rect.right - slant * (rect.bottom - face.top - rim) / innerHeight,
          )));
          const hit = document.elementFromPoint(face.x + face.width / 2, face.y + face.height / 2);
          return {
            name: button.getAttribute('aria-label'), label: label.textContent.trim(), lines: lines.length,
            slant, clearance, width: face.width, height: face.height, hit: button.contains(hit),
            vertical: lines.every(rect => rect.top >= face.top + rim && rect.bottom <= face.bottom - rim),
          };
        }));
        expect(faces).toHaveLength(6);
        for (const face of faces) {
          expect.soft(face.label, face.name).toBe(face.name);
          expect.soft(face.lines, face.name).toBeGreaterThan(0);
          expect.soft(face.slant, face.name).toBeGreaterThan(0);
          expect.soft(face.clearance, `${face.name} painted clearance`).toBeGreaterThanOrEqual(.75);
          expect.soft(Math.min(face.width, face.height), face.name).toBeGreaterThanOrEqual(43.99);
          expect.soft(face, face.name).toMatchObject({ hit: true, vertical: true });
        }

        if (width === 667) {
          const next = garage.locator('#garage-angle-next');
          await expect(next).toBeInViewport({ ratio: .99 });
          expect(await next.evaluate(button => {
            const { x, y, width, height } = button.getBoundingClientRect();
            return Math.min(width, height) >= 44 && button.contains(document.elementFromPoint(x + width / 2, y + height / 2));
          }), 'camera Next is a full, unobstructed target before scrolling').toBe(true);
          await next.tap();
          await expect(garage.locator('#garage-angle-name')).toHaveAttribute('data-angle', 'front');
        }
      });
    });
  }
}


for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
  test(`Studio pinch keeps the adjusted zoom in a fixed view ${viewport.width}×${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', enabled: false })));
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await openGarage(page);
    await page.locator('#garage-studio-open').click();
    await chooseGarageAngle(page, 'front');
    const preview = page.locator('#garage-preview');
    const orbit = page.locator('#garage-auto-rotate');
    await expect(orbit).toHaveAttribute('aria-pressed', 'false');
    const box = await preview.boundingBox();
    const x = Math.round(box.x + box.width / 2);
    const y = Math.round(box.y + box.height / 2);
    const left = { id: 1, x: x - 35, y };
    const right = { id: 2, x: x + 35, y };
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [left, right] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [left, { ...right, x: x + 55 }] });
    await expect(preview).toHaveAttribute('data-camera-zoom', '0.778');
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(orbit).toHaveAttribute('aria-pressed', 'false');
    await expect(preview).toHaveAttribute('data-camera-zoom', '0.778');
    await expect(preview).toHaveAttribute('data-camera-yaw', '3.142');
  });
}

test('scenario 3 — Paint migration preserves original entitlement after preview and close', async ({ page }) => {
  await page.goto('/');
  await page.locator('#garage-button').click();
  await page.locator('#garage-studio-open').click();
  await openGarageSection(page, 'paints');
  await page.locator('[data-paint="obsidian"]').click();
  await expect(page.locator('#garage-equip')).toBeDisabled();
  await page.locator('#garage-close').click();
  await expect(page.locator('#garage-screen')).toBeHidden();
  await page.locator('#garage-button').click();
  await expect(page.locator('[data-paint="pearl"]')).toHaveAttribute('aria-pressed', 'true');
});

test('scenario 4 — Browser back releases Studio without trapping race controls', async ({ page }) => {
  await page.goto('/');
  await page.locator('#garage-button').click();
  await page.locator('#garage-studio-open').click();
  await page.goBack();
  await expect(page.locator('#garage-screen')).toHaveAttribute('data-page', 'home');
  await page.goBack();
  await expect(page.locator('#garage-screen')).toBeHidden();
  await page.locator('#start-button').click();
  await expect(page.locator('body')).not.toHaveAttribute('data-phase', 'ready');
});

test('studio design — paint states and default restoration reflect actual ownership', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('#garage-button').click();
  await page.locator('#garage-studio-open').click();
  await expect(page.locator('[data-paint="pearl"]')).toHaveAttribute('data-state', 'equipped');
  await expect(page.locator('[data-paint="obsidian"]')).toHaveAttribute('data-state', 'locked');
  await openGarageSection(page, 'paints');
  await page.locator('[data-paint="obsidian"]').click();
  await expect(page.locator('#garage-equip')).toBeDisabled();
  await openGarageSection(page, 'paints');
  await page.locator('#garage-restore-default').click();
  await expect(page.locator('[data-paint="pearl"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#garage-preview #world')).toBeVisible();
});

// Regression: the showroom is announced in the selected language, not as an English-only aria label.
test('garage showroom accessible label follows the active locale', async ({ page }) => {
  await page.goto('/');
  await selectLocale(page, 'zh-TW');
  await page.locator('#garage-button').click();
  await expect(page.locator('#garage-screen .garage-visual')).toHaveAttribute('aria-label', '3D 車輛展示間');
  await page.locator('#garage-close').click();
  await selectLocale(page, 'en');
  await page.locator('#garage-button').click();
  await expect(page.locator('#garage-screen .garage-visual')).toHaveAttribute('aria-label', '3D vehicle showroom');
});

test('restoring default paint persists an equipped owned finish across close and reopen', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-stars', JSON.stringify({ coast: 3 }));
    localStorage.setItem('skyline-rush-paint', JSON.stringify('aurora'));
  });
  await page.goto('/');
  await page.locator('#garage-button').click();
  await page.locator('#garage-studio-open').click();
  await expect(page.locator('[data-paint="aurora"]')).toHaveAttribute('data-state', 'equipped');
  await openGarageSection(page, 'paints');
  await page.locator('#garage-restore-default').click();
  await expect(page.locator('[data-paint="pearl"]')).toHaveAttribute('data-state', 'equipped');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('skyline-rush-paint')))).toBe('pearl');
  await page.locator('#garage-close').click();
  await expect(page.locator('#garage-screen')).toBeHidden();
  await page.locator('#garage-button').click();
  await expect(page.locator('[data-paint="pearl"]')).toHaveAttribute('data-state', 'equipped');
});

test('locked paint state is announced in active language without pretending it is owned', async ({ page }) => {
  await page.goto('/');
  await selectLocale(page, 'zh-TW');
  await page.locator('#garage-button').click();
  await page.locator('#garage-studio-open').click();
  await expect(page.locator('[data-paint="obsidian"]')).toHaveAttribute('aria-label', /未解鎖/);
  await openGarageSection(page, 'paints');
  await page.locator('[data-paint="obsidian"]').click();
  await expect(page.locator('#garage-equip')).toBeDisabled();
  await expect(page.locator('#garage-restore-default')).toBeVisible();
});

for (const [width, height] of [[1440, 900], [820, 1180], [390, 844], [844, 390]]) {
  test(`turntable centres the full car and reaches close-up and wide views at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await openGarage(page);
    await page.locator('#garage-studio-open').click();
    const preview = page.locator('#garage-preview');
    const zoomIn = page.locator('#garage-zoom-in'), zoomOut = page.locator('#garage-zoom-out');
    const bounds = async () => {
      await expect(preview).toHaveAttribute('data-car-bounds', /minX/);
      return JSON.parse(await preview.getAttribute('data-car-bounds'));
    };
    const fill = b => Math.max(b.maxX - b.minX, b.maxY - b.minY) / 2;
    for (const angle of width === 390 ? ['front', 'rear', 'side', 'top', 'cinematic'] : ['cinematic']) {
      await chooseGarageAngle(page, angle);
      const full = await bounds();
      expect(full.inFrame, `${angle} default`).toBe(true);
      // Straight-on views reserve more space for the open panels than three-quarter views.
      const fullCarFloor = angle === 'front' || angle === 'rear' ? .55 : .62;
      expect(fill(full), `${angle} default uses the bay`).toBeGreaterThan(fullCarFloor);
      expect(Math.abs(full.maxX + full.minX), `${angle} horizontal centre`).toBeLessThan(.16);
      expect(Math.abs(full.maxY + full.minY), `${angle} vertical centre`).toBeLessThan(.23);
      // All five angles' zoom extremes are covered by the Three.js stage test.
      // Drive the actual buttons once per viewport instead of refiring 90 UI clicks at phone width.
      if (angle !== 'cinematic') continue;
      const doors = page.locator('#garage-doors');
      const options = page.locator('#garage-view-options-toggle');
      if (await options.isVisible()) await expect(options).toHaveAttribute('aria-expanded', 'false');
      const yaw = await preview.getAttribute('data-camera-yaw');
      await expect(doors).toBeVisible();
      await expect(doors).toBeEnabled();
      await doors.click();
      await expect(doors).toHaveAttribute('aria-checked', 'true');
      expect((await bounds()).inFrame, 'opened panels fit without pulling the camera away').toBe(true);
      await expect(preview).toHaveAttribute('data-camera-yaw', yaw);
      await expect(preview).toHaveAttribute('data-camera-zoom', '1.000');
      await doors.click();
      await expect(doors).toHaveAttribute('aria-checked', 'false');
      await zoomIn.click();
      expect(fill(await bounds()), `${angle} first + click is visible`).toBeGreaterThan(fill(full) * 1.06);
      for (let i = 0; i < 5; i++) await zoomIn.click();
      await expect(preview).toHaveAttribute('data-camera-zoom', '0.500');
      expect(fill(await bounds()), `${angle} intentional detail crop`).toBeGreaterThan(fill(full) * 1.35);
      await expect(page.locator('#garage-angle-name')).toHaveAttribute('data-angle', angle);
      for (let i = 0; i < 12; i++) await zoomOut.click();
      await expect(preview).toHaveAttribute('data-camera-zoom', '2.400');
      const wide = await bounds();
      expect(wide.inFrame, `${angle} stays in view with space for the trail`).toBe(true);
      expect(fill(wide)).toBeLessThan(fill(full) * .8);
      await openViewOptions(page);
      await page.locator('#garage-reset').click();
      await expect(preview).toHaveAttribute('data-camera-zoom', '1.000');
    }
  });
}

test('Studio entry has one sheen and a steady accent, and stills under Reduced Motion', async ({ page }) => {
  await page.goto('/');
  await page.locator('#garage-button').click();
  const entry = page.locator('#garage-studio-open');
  await expect(entry).toBeVisible();
  const animations = () => entry.evaluate(node => [getComputedStyle(node).animationName, getComputedStyle(node, '::after').animationName]);
  await expect.poll(animations).toEqual(['none', 'garage-entry-sheen']);
  expect(await entry.evaluate(node => getComputedStyle(node, '::after').animationIterationCount)).toBe('1');
  expect(await entry.evaluate(node => getComputedStyle(node).boxShadow)).not.toBe('none');
  // The shared heading-button rule once repainted it flat #1b3044 over the accent gradient.
  expect(await entry.evaluate(node => getComputedStyle(node).backgroundImage)).toContain('linear-gradient'); // settled: static stylesheet
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(animations).toEqual(['none', 'none']);
});

// Studio picks its five angles with the same ‹ name › stepper as the Home/Garage dock, not a row of angle buttons.
for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1440, height: 900 }]) {
  test(`Studio camera angle uses a two-arrow stepper ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const name = page.locator('#garage-angle-name');
    for (const locale of ['en', 'zh-TW']) {
      if (locale !== 'en') await selectLocale(page, locale); // the locale picker sits behind the Garage dialog
      await openGarage(page);
      await page.locator('#garage-studio-open').click();
      await expect(page.locator('#garage-screen')).toHaveAttribute('data-page', 'studio');
      await expect(name).toBeVisible();
      await expect(page.locator('[data-garage-angle]')).toHaveCount(0);
      await expect(name, 'the opening orbit is not one of the presets').not.toHaveAttribute('data-angle', /./);
      for (const angle of ['front', 'rear', 'side', 'top', 'cinematic', 'front']) {
        await page.locator('#garage-angle-next').click();
        await expect(name).toHaveAttribute('data-angle', angle);
        await expect(page.locator('#garage-auto-rotate')).toHaveAttribute('aria-pressed', 'false');
        const [prev, label, next] = await Promise.all(['#garage-angle-prev', '#garage-angle-name', '#garage-angle-next'].map(s => page.locator(s).boundingBox()));
        expect(prev.width >= 44 && prev.height >= 44 && next.width >= 44 && next.height >= 44, 'arrows keep 44px targets').toBe(true);
        expect(prev.x + prev.width <= label.x + 1 && label.x + label.width <= next.x + 1, `${locale} ${angle}: name sits between the arrows`).toBe(true);
        expect(await name.evaluate(el => el.scrollWidth > el.clientWidth), `${locale} ${angle}: name is cut`).toBe(false);
      }
      await page.locator('#garage-angle-prev').click();
      await expect(name).toHaveAttribute('data-angle', 'cinematic');
      await expect(name).toHaveText(locale === 'en' ? '3/4 view' : '斜後方');
      await page.locator('#garage-angle-prev').click();
      await openViewOptions(page);
      await page.locator('#garage-reset').click(); // Reset returns to the 3/4 view (src/garage-ui.ts)
      await expect(name).toHaveAttribute('data-angle', 'cinematic');
      await page.locator('#garage-studio-back').click();
      await page.locator('#garage-close').click();
    }
  });
}


test('reselecting or changing the Studio category keeps a manually chosen angle', async ({ page }) => {
  await page.goto('/');
  await openGarage(page);
  await page.locator('#garage-studio-open').click();
  await openGarageSection(page, 'paints');
  const preview = page.locator('#garage-preview');
  const angle = page.locator('#garage-angle-name');
  await preview.focus();
  await preview.press('ArrowLeft');
  const yaw = await preview.getAttribute('data-camera-yaw');
  const selected = page.locator('[data-garage-section="paints"]');
  await expect(selected).toHaveAttribute('aria-pressed', 'true');
  await selected.click();
  await expect(preview).toHaveAttribute('data-camera-yaw', yaw);
  await openGarageSection(page, 'effects');
  await expect(page.locator('[data-garage-section="effects"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(angle).not.toHaveAttribute('data-angle');
  await expect(preview).toHaveAttribute('data-camera-yaw', yaw);
});
