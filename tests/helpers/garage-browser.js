import { expect } from '@playwright/test';

export async function openGarageSection(page, section) {
  const button = page.locator(`[data-garage-section="${section}"]`);
  if (await button.getAttribute('aria-pressed') !== 'true') await button.click();
}

export async function scrollArtworkIntoView(image) {
  // A disclosure can still grow after a scroll request has reached its current limit.
  await expect.poll(() => image.evaluate(node => new Promise(resolve => {
    node.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    const observer = new IntersectionObserver(([entry]) => {
      observer.disconnect();
      resolve(entry.isIntersecting);
    });
    observer.observe(node);
  })), { message: 'artwork enters the visible scroll pane' }).toBe(true);
}

// The wide default now uses its own showroom stage. Tests that explicitly
// inspect the shared road-scene car should first use the real Road control.
export async function useGarageRoadView(page) {
  const control = page.locator('#garage-showroom-switch');
  if (await control.isVisible() && await control.getAttribute('aria-pressed') === 'true') {
    await control.click();
    await control.evaluate(el => {
      if (el.getAttribute('aria-pressed') !== 'false') throw new Error('Garage Road view did not activate');
    });
  }
}

// Studio secondary camera and lighting controls live in the View options disclosure.
// On Garage Home those controls are already inline.
export async function openViewOptions(page) {
  const toggle = page.locator('#garage-view-options-toggle');
  if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
}
