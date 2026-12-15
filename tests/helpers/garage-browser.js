export async function openGarageSection(page, section) {
  const button = page.locator(`[data-garage-section="${section}"]`);
  if (await button.getAttribute('aria-pressed') !== 'true') await button.click();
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

// On a narrow Inspect stage the secondary switches (wing, doors, lights, orbit, reset)
// fold behind one View options button. Opens it when shown; a no-op on wide stages.
export async function openViewOptions(page) {
  const toggle = page.locator('#garage-view-options-toggle');
  if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
}
