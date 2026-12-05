import { ciTimeout } from './helpers/ci.js';
import { expect, gotoHome, settled, test } from './helpers/test.js';

async function openGallery(page) {
  await gotoHome(page);
  await page.locator('#lobby-tracks-toggle').click();
  const chooser = page.locator('#track-chooser');
  await settled(chooser);
  const shelf = chooser.locator('.track-select');
  return { chooser, shelf, cards: shelf.locator('.track-card-select') };
}

const aligned = (card, axis) => card.evaluate((node, axis) => {
  const shelf = node.closest('.track-select');
  const [viewport, box] = [shelf.getBoundingClientRect(), node.getBoundingClientRect()];
  const horizontal = axis === 'x';
  const size = horizontal ? shelf.clientWidth : shelf.clientHeight;
  const prior = horizontal ? shelf.scrollLeft : shelf.scrollTop;
  const max = horizontal ? shelf.scrollWidth - size : shelf.scrollHeight - size;
  const center = horizontal ? box.left + box.width / 2 - viewport.left : box.top + box.height / 2 - viewport.top;
  const wanted = Math.max(0, Math.min(max, prior + center - size / 2));
  return Math.abs(prior - wanted) <= 1.5;
}, axis);

const scrollPosition = shelf => shelf.evaluate(el => [el.scrollLeft, el.scrollTop, window.scrollX, window.scrollY]);

test.describe('fine-pointer horizontal desktop gallery', () => {
  test.use({ viewport: { width: 1260, height: 800 }, reducedMotion: 'no-preference' });

  test('a glide starts without a jump and yields immediately to manual input or reduced motion', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', comfortable: false })));
    const { shelf, cards } = await openGallery(page);
    const card = cards.nth(2);
    const capture = await card.evaluate(node => {
      const list = node.closest('.track-select');
      const before = list.scrollLeft;
      node.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
      const active = list.hasAttribute('data-track-gliding');
      const after = list.scrollLeft;
      const snap = getComputedStyle(list).scrollSnapType;
      list.dispatchEvent(new WheelEvent('wheel', { deltaX: 40, bubbles: true }));
      return { before, after, active, snap, released: !list.hasAttribute('data-track-gliding') };
    });
    expect(capture).toMatchObject({ before: 0, after: 0, active: true, snap: 'none', released: true });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await card.click();
    await expect(shelf).not.toHaveAttribute('data-track-gliding', '');
    await expect.poll(() => aligned(card, 'x')).toBe(true);
  });

  test('click and keyboard center real posters, clamp the ends, and never change Home until Confirm', async ({ page }) => {
    test.setTimeout(ciTimeout(85_000));
    const { chooser, shelf, cards } = await openGallery(page);
    const middle = cards.nth(2);
    const first = cards.first();
    const last = cards.last();
    const footer = chooser.locator('.track-chooser-footer');
    const before = await footer.boundingBox();
    await expect(middle).toBeInViewport({ ratio: 1 });
    await middle.click();
    await expect(middle).toBeFocused();
    await expect(middle).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => aligned(middle, 'x')).toBe(true);
    await expect(chooser.locator('#track-gallery-prev')).toHaveAttribute('aria-disabled', 'false');
    const nearby = cards.nth(3);
    await page.keyboard.press('ArrowRight');
    await expect(nearby).toBeFocused();
    await expect.poll(() => aligned(nearby, 'x')).toBe(true);
    await expect(middle).toHaveAttribute('aria-pressed', 'true');

    await page.keyboard.press('End');
    await expect(last).toBeFocused();
    await expect(last).toBeInViewport({ ratio: 1 });
    await expect.poll(() => aligned(last, 'x')).toBe(true);
    await expect(middle).toHaveAttribute('aria-pressed', 'true');
    await expect(chooser.locator('#track-gallery-next')).toHaveAttribute('aria-disabled', 'true');
    await page.keyboard.press('Enter');
    await expect(last).toHaveAttribute('aria-pressed', 'true');

    await page.keyboard.press('Home');
    await expect(first).toBeFocused();
    await expect(first).toBeInViewport({ ratio: 1 });
    await expect.poll(() => scrollPosition(shelf)).toEqual([0, 0, 0, 0]);
    await expect(chooser.locator('#track-gallery-prev')).toHaveAttribute('aria-disabled', 'true');
    expect(await footer.boundingBox()).toEqual(before);
    const brief = footer.locator('#track-choose-brief');
    await expect(brief).toContainText('Rift Spine');
    expect(await brief.evaluate(el => {
      const box = el.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(el);
      return [...range.getClientRects()].every(line => line.left >= box.left - 1 &&
        line.right <= box.right + 1 && line.top >= box.top - 1 && line.bottom <= box.bottom + 1);
    })).toBe(true);
    await expect(last).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', 'coast');

    await chooser.getByRole('button', { name: 'Desert', exact: true }).click();
    await expect(chooser.locator('.track-card-select:visible')).toHaveCount(2);
    await expect(last).toBeHidden();
    await expect(last).toHaveAttribute('aria-pressed', 'true');
    const dune = chooser.locator('[data-upcoming-track="dune-tempest"]');
    await dune.click();
    await expect(dune).toBeFocused();
    await expect(dune).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => scrollPosition(shelf)).toEqual([0, 0, 0, 0]);
    await expect(chooser.locator('#track-gallery-next')).toHaveAttribute('aria-disabled', 'true');
  });
});

test.describe('fine-pointer desktop grid', () => {
  test.use({ viewport: { width: 900, height: 535 }, reducedMotion: 'reduce' });

  test('moves only the vertical card grid when a visible row is selected', async ({ page }) => {
    test.setTimeout(ciTimeout(55_000));
    const { shelf, cards } = await openGallery(page);
    const index = await shelf.evaluate(el => {
      const frame = el.getBoundingClientRect();
      const max = el.scrollHeight - el.clientHeight;
      return [...el.querySelectorAll('.track-card-select')].findIndex(card => {
        const rect = card.getBoundingClientRect();
        const target = rect.top + rect.height / 2 - frame.top - el.clientHeight / 2;
        return rect.top >= frame.top && rect.bottom <= frame.bottom && target >= 12 && target <= max;
      });
    });
    expect(index).toBeGreaterThanOrEqual(0);
    const card = cards.nth(index);
    await card.click();
    await expect(card).toBeFocused();
    await expect(card).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => aligned(card, 'y')).toBe(true);
    await expect.poll(async () => {
      const [left, top, pageX, pageY] = await scrollPosition(shelf);
      return left === 0 && top > 0 && pageX === 0 && pageY === 0;
    }).toBe(true);
  });
});

test.describe('touch on a wide track gallery', () => {
  test.use({ viewport: { width: 1260, height: 800 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

  test('tapping a visible card stages it without moving the scroller', async ({ page }) => {
    test.setTimeout(ciTimeout(55_000));
    const { shelf, cards } = await openGallery(page);
    const card = cards.nth(2);
    await expect(card).toBeInViewport({ ratio: 1 });
    const before = await scrollPosition(shelf);
    await card.tap();
    await expect(card).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => scrollPosition(shelf)).toEqual(before);
  });
});
