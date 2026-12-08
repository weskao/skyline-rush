import { ciTimeout } from './ci.js';

// isVisible() does not wait: called before Home mounts it saw no option and expanded the Mode list for nothing
// (cup-recovery desktop overflowed #intro by 82px on CI). Wait until the option or the toggle is shown first.
const lobbyShown = (page, option) => option.or(page.locator('#lobby-modes-toggle')).filter({ visible: true }).first().waitFor();

export async function openLobbyModes(page, action = 'click') {
  const options = page.locator('#lobby-mode-options');
  await lobbyShown(page, options);
  if (!await options.isVisible()) {
    await page.locator('#lobby-modes-toggle')[action]();
    await options.waitFor({ state: 'visible' });
  }
}

export async function openLobbyTracks(page) {
  if (!await page.locator('#lobby-track-options').isVisible()) {
    await page.locator('#lobby-tracks-toggle').click();
  }
}

export async function closeLobbyModes(page, action = 'click') {
  const options = page.locator('#lobby-mode-options');
  if (!await options.isVisible()) return;
  await page.locator('#mode-gallery-done')[action]();
  await options.waitFor({ state: 'hidden' });
}

export async function clickLobbyOption(page, selector, action = 'click') {
  if (/\[data-(?:upcoming-)?track=/.test(selector)) {
    await openLobbyTracks(page);
    const chooser = page.locator('#track-chooser');
    await chooser.locator(selector).first()[action]();
    await page.locator('#track-choose-confirm')[action]();
    // Clicking starts an asynchronous pack transfer, not necessarily a committed selection.
    // Wait for successful confirmation; a failed download must fail the calling test.
    await chooser.waitFor({ state: 'hidden', timeout: ciTimeout(120000) });
    await chooser.locator(selector + '[aria-current="true"]').first().waitFor({ state: 'attached' });
    return;
  }
  const option = page.locator(selector);
  await lobbyShown(page, option);
  if (!await option.isVisible()) await openLobbyModes(page);
  await option[action]();
  if (!selector.includes('data-race-mode="eventlab"')) await closeLobbyModes(page, action);
}
