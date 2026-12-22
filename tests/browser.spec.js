import { toggleSettingsSection, toggleAirflowPreview } from './helpers/settings-browser.js';
import { test, expect, chromium, gotoHome, waitForHome, waitForRaceRunning } from './helpers/test.js';
import { saveArtifact } from './helpers/artifact.js';
import { test as gameplayTest } from './helpers/gameplay-browser.js';
import { slow, ciTimeout } from './helpers/ci.js';
import { resizeTo } from './helpers/viewport.js';
import { recordTrackId } from '../src/record-layout.ts';

// Core browser flows. Touch-controls geometry and gestures run once per layout class: the portrait phone test boots at
// 390x844 and resizes the live page to 320x740 (tests/helpers/viewport.js), landscape boots 844x390 alone; only the
// saved-controls tests that need a fresh load per size stay per size. Pure control-settings validation is unit-tested
// in tests/control-settings.test.js and tests/typed-control-settings.test.js.


// Where autoplay is blocked (CI runners), the music prompt appears after 600ms over the settings buttons.
const dismissMusicPrompt = async page => {
  await page.waitForTimeout(700);
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
};

// The VFX panel's dropdowns; Home's race setup has its own "Showcase camera" picker.
const pick = async (page, name, option) => {
  await page.locator('#settings-display').getByRole('combobox', { name, exact: true }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
};

// Touch players default to slide steering; legacy button tests pin Buttons mode (and any other prefs) before the page loads.
const useControls = (page, prefs) => page.addInitScript(prefs => localStorage.setItem('skyline-rush-controls', JSON.stringify({ version: 1, ...prefs })), prefs);
// AUTO on (the default) hides the touch GAS button (touch-sprint-buttons.css): a test that reads or presses GAS starts with AUTO off.
const autoOff = page => page.addInitScript(() => localStorage.setItem('skyline-rush-auto', 'off'));

const measureAudio = (profile = false) => {
  const retainCueLevel = profile === true;
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function(destination, ...args) {
    // Offline score rendering also connects to an AudioDestinationNode.
    // Its closed render buffers must never replace the audible output meter.
    if (destination instanceof AudioDestinationNode && this.context instanceof AudioContext) {
      const analyser = this.context.createAnalyser();
      // Use a recent audio window for music changes, but retain older samples for UI cues.
      analyser.fftSize = profile === 'music' ? 2048 : 32768;
      connect.call(this, analyser);
      window.audioState = () => this.context.state;
      window.audioLevel = () => {
        const data = new Float32Array(analyser.fftSize);
        analyser.getFloatTimeDomainData(data);
        return Math.sqrt(data.reduce((sum, value) => sum + value * value, 0) / data.length);
      };
      if (retainCueLevel) {
        // Measure rendered samples on the audio thread, which keeps running through a stalled WebGL frame.
        const moduleUrl = URL.createObjectURL(new Blob([`
          registerProcessor('cue-peak-meter', class extends AudioWorkletProcessor {
            peak = 0;
            process(inputs) {
              const samples = inputs[0][0];
              if (samples?.length) {
                const rms = Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
                if (rms > this.peak) {
                  this.peak = rms;
                  this.port.postMessage(rms);
                }
              }
              return true;
            }
          });
        `], { type: 'text/javascript' }));
        const ready = this.context.audioWorklet.addModule(moduleUrl).finally(() => URL.revokeObjectURL(moduleUrl));
        let tap;
        window.armAudioCueMeter = async () => {
          await ready;
          if (tap) { this.disconnect(tap); tap.port.close(); }
          tap = new AudioWorkletNode(this.context, 'cue-peak-meter', { numberOfOutputs: 0 });
          let peakRms = 0;
          tap.port.onmessage = ({ data }) => { peakRms = data; };
          window.audioCueLevel = () => peakRms;
          connect.call(this, tap);
        };
      }
    }
    return connect.call(this, destination, ...args);
  };
};
const audioSwitch = (page, name) => page.getByRole('switch', { name });

test('lobby wordmark keeps the current page and selection', async ({ page }) => {
  await page.goto('/');
  await dismissMusicPrompt(page);
  const selected = await page.locator('#intro').getAttribute('data-lobby-track');
  const origin = await page.evaluate(() => performance.timeOrigin);
  await page.locator('#intro .intro-wordmark').click();
  await expect(page.locator('#intro')).toBeVisible();
  await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', selected);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin);
});

test('start screen leads with the game name and one dominant start action', async ({ page }) => {
  await page.goto('/');
  await dismissMusicPrompt(page);
  const wordmark = page.locator('#intro .intro-wordmark');
  await expect(wordmark).toHaveText('SKYLINE RUSH');
  const size = async locator => parseFloat(await locator.evaluate(element => getComputedStyle(element).fontSize));
  expect(await size(wordmark)).toBeGreaterThan(await size(page.locator('#intro-title')));
  const start = page.locator('#start-button');
  expect((await start.boundingBox()).height).toBeGreaterThanOrEqual(58);
  await expect(start).toHaveCSS('text-transform', 'uppercase');
  await expect(page.locator('#intro .history-button')).toHaveCSS('border-top-style', 'solid');
  const [startBox, historyBox] = [await start.boundingBox(), await page.locator('#intro .history-button').boundingBox()];
  expect(Math.abs((startBox.y + startBox.height / 2) - (historyBox.y + historyBox.height / 2))).toBeLessThan(2);
});

test('airflow showcase, presets, views and boost coexist without shader errors', async ({ page }) => {
  test.setTimeout(ciTimeout(120000));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await gotoHome(page);
  await page.keyboard.press('v');
  await expect(page.locator('#airflow-toggle')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#airflow-hud')).toHaveAttribute('aria-hidden', 'false');
  await expect(page.locator('#speed')).toHaveText('0');
  await toggleSettingsSection(page, 'display');
  await pick(page, 'Aerodynamics', 'High downforce');
  await expect(page.locator('#aero-mode')).toHaveText('HIGH DOWNFORCE');
  for (const preset of ['Realistic', 'Extreme · sci-fi', 'Cinematic']) await pick(page, 'Visual style', preset);
  for (const quality of ['Low', 'Medium', 'High']) await pick(page, 'Quality', quality);
  for (const view of ['Front', 'Left', 'Right', 'Orbit', 'Rear']) {
    await pick(page, 'Showcase camera', view);
    await page.waitForTimeout(250);
  }
  await toggleSettingsSection(page, 'display');
  await page.waitForTimeout(600);
  await saveArtifact(page, { path: 'artifacts/aero-downforce.jpeg', quality: 70 });
  await expect(page.locator('#track-note')).toBeHidden();
  await expect(page.locator('#aero-start')).toHaveCount(0);
  const startButton = page.locator('#start-button');
  await expect(startButton).toBeVisible();
  expect((await startButton.boundingBox()).y).toBeGreaterThan(900 * 0.75);
  await page.getByRole('button', { name: 'Start race', exact: true }).click();
  await expect(page.locator('#race-status')).toHaveText('RACING');
  await page.keyboard.down('w'); await page.keyboard.down('Shift');
  await expect(page.locator('#boost-status')).toHaveText('BOOST ENGAGED');
  // The first race frames after the showcase compile shaders; on CI each one advances the clamped game step only once.
  await expect.poll(async () => Number(await page.locator('#fuel-value').textContent()), { timeout: ciTimeout(60000) }).toBeLessThan(98);
  await page.keyboard.press('v');
  await expect(page.locator('#airflow-toggle')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#boost-status')).toHaveText('BOOST ENGAGED');
  await page.keyboard.up('Shift');
  await expect(page.locator('#boost-status')).toHaveText('BOOST RECHARGING');
  await page.keyboard.press('Escape');
  await expect(page.locator('#race-status')).toHaveText('PAUSED');
  // Capture the restart HUD in the countdown frame, before AUTO launches the car at GO.
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      if (document.body.dataset.phase !== 'countdown') return;
      window.__airflowRestartHud = {
        fuel: document.getElementById('fuel-value').textContent,
        speed: document.getElementById('speed').textContent,
      };
      observer.disconnect();
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ['data-phase'] });
  });
  await page.keyboard.press('Backspace');
  await expect.poll(() => page.evaluate(() => window.__airflowRestartHud)).toEqual({ fuel: '100', speed: '0' });
  expect(errors).toEqual([]);
});

test('starting with a VFX control focused hands the keyboard back to driving', async ({ page }) => {
  await page.goto('/');
  await dismissMusicPrompt(page);
  await toggleSettingsSection(page, 'display');
  await page.getByRole('combobox', { name: 'Visual style', exact: true }).focus();
  await page.locator('#settings-close').click();
  await expect(page.locator('#settings-button')).toBeFocused();
  await page.locator('#start-button').click();
  await expect(page.locator('#race-status')).toHaveText('RACING');
  await expect(page.locator('#settings-display')).toBeHidden();
  await page.keyboard.down('w');
  await expect.poll(async () => Number(await page.locator('#speed').textContent())).toBeGreaterThan(20);
  await page.keyboard.down('d');
  await expect.poll(async () => parseFloat(await page.evaluate(() => document.querySelector('.flight-director').style.getPropertyValue('--flight-bank')))).toBeLessThan(-2);
});

for (const [name, viewport] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]]) test(`${name} settings keeps its controls in one dialog`, async ({ page }) => {
  await page.setViewportSize(viewport);
  await page.goto('/');
  await dismissMusicPrompt(page);
  await toggleSettingsSection(page, 'display');
  const quality = page.getByRole('combobox', { name: 'Quality', exact: true });
  await quality.click();
  await expect(quality).toHaveAttribute('aria-expanded', 'true');
  await page.locator('#controls-button').click();
  await expect(page.locator('#controls-panel')).toBeVisible();
  await expect(quality).toBeHidden();
  await page.locator('#settings-close').click();
  await expect(page.locator('#settings-panel')).toBeHidden();
  await expect(page.locator('#settings-button')).toBeFocused();
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) test(`${viewport.width}x${viewport.height} language button opens from its top border`, async ({ page }) => {
  await page.setViewportSize(viewport);
  await page.goto('/');
  await dismissMusicPrompt(page);
  await toggleSettingsSection(page, 'language');
  const language = page.getByRole('combobox', { name: 'Language', exact: true });
  const box = await language.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + 1);
  await expect(language).toHaveAttribute('aria-expanded', 'true');
});

test('mobile VFX controls fit, persist and respect reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await dismissMusicPrompt(page);
  await toggleAirflowPreview(page);
  await toggleSettingsSection(page, 'display');
  await page.locator('[data-vfx="comfortable"]').check();
  await pick(page, 'Quality', 'Low');
  const panel = await page.locator('.vfx-settings').boundingBox();
  expect(panel.x).toBeGreaterThanOrEqual(0);
  expect(panel.x + panel.width).toBeLessThanOrEqual(360);
  expect((await page.locator('#settings-panel').boundingBox()).y).toBeGreaterThanOrEqual(0);
  await saveArtifact(page, { path: 'artifacts/aero-settings-mobile.jpeg', quality: 70 });
  await page.reload();
  await dismissMusicPrompt(page);
  await toggleSettingsSection(page, 'display');
  await expect(page.locator('[data-vfx="comfortable"]')).toBeChecked();
  await expect(page.getByRole('combobox', { name: 'Quality', exact: true })).toHaveText('Low');
  await expect(page.locator('.speed-streaks')).toBeHidden();
  // The first switch-off asks in game (tests/toggle-feedback-browser.spec.js covers Cancel).
  await page.locator('[data-vfx="enabled"]').click();
  await page.locator('#confirm-accept').click();
  await expect(page.locator('[data-vfx="enabled"]')).not.toBeChecked();
  await expect(page.locator('#airflow-toggle')).toBeDisabled();
  await expect(page.locator('#airflow-hud')).toHaveAttribute('aria-hidden', 'true');
  await toggleSettingsSection(page, 'display');
  await page.getByRole('button', { name: 'Start race', exact: true }).click();
  await expect(page.locator('#race-status')).toHaveText('RACING');
});

const stored = (page, key) => page.evaluate(key => localStorage.getItem(key), key);

test('music and sound effects start on and each remember an off choice in localStorage', async ({ page }) => {
  await page.goto('/');
  await page.locator('#settings-button').click();
  await expect(audioSwitch(page, 'Music')).toHaveAttribute('aria-checked', 'true');
  await expect(audioSwitch(page, 'Sound effects')).toHaveAttribute('aria-checked', 'true');
  await audioSwitch(page, 'Music').click();
  await expect(audioSwitch(page, 'Music')).toHaveAttribute('aria-checked', 'false');
  await expect.poll(() => stored(page, 'skyline-rush-music')).toBe('off');
  await audioSwitch(page, 'Sound effects').click();
  await expect.poll(() => stored(page, 'skyline-rush-sound')).toBe('off');
  await page.reload();
  await page.locator('#settings-button').click();
  await expect(audioSwitch(page, 'Music')).toHaveAttribute('aria-checked', 'false');
  await expect(audioSwitch(page, 'Sound effects')).toHaveAttribute('aria-checked', 'false');
  await page.locator('#settings-close').click();
  await expect(page.locator('#settings-panel')).toBeHidden();
});

const volumeSlider = (page, name) => page.getByRole('slider', { name: `${name} volume` });

test('each channel has a volume slider; muting keeps its level, unmuting restores it, and both survive a reload', async ({ page }) => {
  await page.goto('/');
  await page.locator('#settings-button').click();
  const music = volumeSlider(page, 'Music');
  await expect(music).toHaveValue('100');
  await expect(volumeSlider(page, 'Sound effects')).toHaveValue('100');
  await music.focus();
  for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowLeft');
  await expect(music).toHaveValue('40');
  await expect(music).toHaveAttribute('aria-valuetext', '40%');
  await expect.poll(() => stored(page, 'skyline-rush-music-volume')).toBe('40');
  await audioSwitch(page, 'Music').click();
  await expect(audioSwitch(page, 'Music')).toHaveAttribute('aria-checked', 'false');
  await expect(music).toHaveValue('0');
  await expect(music).toHaveAttribute('aria-valuetext', 'Muted');
  await audioSwitch(page, 'Music').click();
  await expect(music).toHaveValue('40');
  await audioSwitch(page, 'Music').click();
  await page.reload();
  await page.locator('#settings-button').click();
  await expect(audioSwitch(page, 'Music')).toHaveAttribute('aria-checked', 'false');
  await audioSwitch(page, 'Music').click();
  await expect(volumeSlider(page, 'Music')).toHaveValue('40');
  await expect(volumeSlider(page, 'Sound effects')).toHaveValue('100');
});

test('dragging a volume slider to zero mutes it and unmuting returns to the level before the drag', async ({ page }) => {
  await page.goto('/');
  await dismissMusicPrompt(page);
  await page.locator('#settings-button').click();
  const effects = volumeSlider(page, 'Sound effects');
  const box = await effects.boundingBox();
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.7, y);
  await page.mouse.down();
  await page.mouse.move(box.x - 20, y, { steps: 8 });
  await page.mouse.up();
  await expect(effects).toHaveValue('0');
  await expect(audioSwitch(page, 'Sound effects')).toHaveAttribute('aria-checked', 'false');
  await audioSwitch(page, 'Sound effects').click();
  await expect(effects).toHaveValue('100');
});

test('a volume slider shows its level live while dragging, before release, without page errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await dismissMusicPrompt(page);
  await page.locator('#settings-button').click();
  const music = volumeSlider(page, 'Music');
  const box = await music.boundingBox();
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width - 2, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.5, y, { steps: 6 });
  const label = audioSwitch(page, 'Music').locator('b');
  await expect(label).not.toHaveText('100%');
  await expect(music).toHaveAttribute('aria-valuetext', await label.textContent());
  await page.mouse.up();
  expect(errors).toEqual([]);
});

test('one quick button mutes everything and brings back each saved level', async ({ page }) => {
  await page.goto('/');
  await dismissMusicPrompt(page);
  await page.locator('#settings-button').click();
  await volumeSlider(page, 'Sound effects').focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowLeft');
  await page.getByRole('button', { name: 'Mute all' }).click();
  await expect(audioSwitch(page, 'Music')).toHaveAttribute('aria-checked', 'false');
  await expect(audioSwitch(page, 'Sound effects')).toHaveAttribute('aria-checked', 'false');
  await expect(volumeSlider(page, 'Sound effects')).toHaveValue('0');
  await page.getByRole('button', { name: 'Unmute all' }).click();
  await expect(volumeSlider(page, 'Music')).toHaveValue('100');
  await expect(volumeSlider(page, 'Sound effects')).toHaveValue('70');
  await expect(page.getByRole('button', { name: 'Mute all' })).toBeVisible();
});

test('the audio panel scrolls instead of running off a short landscape phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 240 });
  await page.goto('/');
  await dismissMusicPrompt(page);
  await page.locator('#settings-button').click();
  const panel = page.locator('#settings-panel');
  const layout = await panel.evaluate(el => {
    const content = el.querySelector('.settings-content');
    return { bottom: el.getBoundingClientRect().bottom, overflow: getComputedStyle(content).overflowY, scrolls: content.scrollHeight > content.clientHeight };
  });
  expect(layout.bottom).toBeLessThanOrEqual(240);
  expect(layout.overflow).toBe('auto');
  expect(layout.scrolls).toBe(true);
  await volumeSlider(page, 'Sound effects').scrollIntoViewIfNeeded();
  await expect(volumeSlider(page, 'Sound effects')).toBeInViewport();
});

test('intro music plays after the first interaction and race music replaces it', async ({ page }) => {
  await page.addInitScript(measureAudio, 'music');
  // Sound does not depend on shader quality; keep software-rendered race frames responsive.
  await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', enabled: false })));
  await page.goto('/');
  await page.locator('#settings-button').click();
  await audioSwitch(page, 'Sound effects').click();
  await expect.poll(() => page.evaluate(() => window.audioLevel?.() ?? 0), { intervals: [50] }).toBeGreaterThan(0.001);
  await audioSwitch(page, 'Music').click();
  await expect(audioSwitch(page, 'Music')).toHaveAttribute('aria-checked', 'false');
  await expect.poll(() => page.evaluate(() => window.audioState())).toBe('running');
  await expect.poll(() => page.evaluate(() => window.audioLevel())).toBeLessThan(0.0001);
  await audioSwitch(page, 'Music').click();
  await page.locator('#settings-close').click();
  await page.getByRole('button', { name: 'Start race', exact: true }).click();
  await expect(page.locator('#race-status')).toHaveText('RACING');
  await expect.poll(() => page.evaluate(() => window.audioLevel()), { intervals: [50] }).toBeGreaterThan(0.001);
});

test('music stops while the page is hidden and comes back when it is shown', async ({ page }) => {
  await page.addInitScript(measureAudio);
  await page.goto('/');
  await page.locator('#settings-button').click();
  await expect.poll(() => page.evaluate(() => window.audioState?.())).toBe('running');
  const setHidden = hidden => page.evaluate(hidden => {
    Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  await setHidden(true);
  await expect.poll(() => page.evaluate(() => window.audioState())).toBe('suspended');
  await setHidden(false);
  await expect.poll(() => page.evaluate(() => window.audioState())).toBe('running');
  await expect.poll(() => page.evaluate(() => window.audioLevel()), { intervals: [50] }).toBeGreaterThan(0.001);
});

// Playwright's autoplay behavior differs from a fresh visit, so emulate a browser that holds audio until a real gesture.
const blockAutoplay = () => {
  let gesture = false;
  for (const type of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(type, () => { gesture = true; }, { capture: true });
  window.AudioContext = class extends AudioContext {
    constructor(...args) { super(...args); super.suspend(); }
    resume() { return gesture ? super.resume() : new Promise(() => {}); }
  };
};
const level = page => page.evaluate(() => window.audioLevel?.() ?? 0);

test('where autoplay is allowed, intro music starts on page load', async ({ baseURL }) => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const page = await browser.newPage();
    await page.addInitScript(measureAudio);
    await page.goto(baseURL);
    await expect.poll(() => level(page), { intervals: [50] }).toBeGreaterThan(0.001);
  } finally {
    await browser.close();
  }
});

for (const [name, gesture] of [['key', page => page.keyboard.press('Shift')], ['tap', page => page.locator('body').dispatchEvent('touchend')]]) {
  test(`where autoplay is blocked, intro music starts on the first ${name} without a prompt`, async ({ page }) => {
    await page.addInitScript(blockAutoplay);
    await page.addInitScript(measureAudio);
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Start race' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Play background music?' })).toHaveCount(0);
    expect(await level(page)).toBeLessThan(0.0001);
    await gesture(page);
    await expect.poll(() => level(page), { intervals: [50] }).toBeGreaterThan(0.001);
  });
}

test('a saved music-off choice stays silent after the first gesture and keeps sound effects on', async ({ page }) => {
  await page.addInitScript(blockAutoplay);
  await page.addInitScript(measureAudio);
  await page.addInitScript(() => localStorage.setItem('skyline-rush-music', 'off'));
  await gotoHome(page);
  await page.keyboard.press('Shift');
  await page.waitForTimeout(500);
  expect(await level(page)).toBeLessThan(0.0001);
  await page.locator('#settings-button').click();
  await expect(audioSwitch(page, 'Music')).toHaveAttribute('aria-checked', 'false');
  await expect(audioSwitch(page, 'Sound effects')).toHaveAttribute('aria-checked', 'true');
});

test('a first visit starts music on the first gesture and leaves audio preferences unset', async ({ page }) => {
  await page.addInitScript(blockAutoplay);
  await page.addInitScript(measureAudio);
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Start race' })).toBeVisible();
  await page.keyboard.press('Shift');
  await expect.poll(() => level(page), { intervals: [50] }).toBeGreaterThan(0.001);
  await page.locator('#settings-button').click();
  await expect(audioSwitch(page, 'Music')).toHaveAttribute('aria-checked', 'true');
  await expect(audioSwitch(page, 'Sound effects')).toHaveAttribute('aria-checked', 'true');
  expect(await stored(page, 'skyline-rush-music')).toBeNull();
  expect(await stored(page, 'skyline-rush-sound')).toBeNull();
});

test('countdown lights, automatic accelerator and brake work without holding the gas', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#assist-button')).toHaveAttribute('aria-pressed', 'true'); // on by default, desktop too
  // The 3-2-1 can end before a later expect reads #speed on CI (278 km/h, run 44892040873): sample every countdown frame.
  await page.evaluate(() => {
    const seen = window.__countdownSpeeds = [];
    const sample = () => {
      if (document.body.dataset.phase === 'countdown') seen.push(document.querySelector('#speed').textContent);
      if (document.body.dataset.phase !== 'racing') requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  await page.getByRole('button', { name: 'Start race', exact: true }).click();
  await expect(page.locator('.start-lights')).toBeVisible();
  await saveArtifact(page, { path: 'artifacts/countdown-polish.jpeg', quality: 70 });
  await expect(page.locator('#race-status')).toHaveText('RACING');
  const countdownSpeeds = await page.evaluate(() => window.__countdownSpeeds);
  expect(countdownSpeeds.length, 'countdown frames were sampled').toBeGreaterThan(0);
  expect(new Set(countdownSpeeds), 'the car holds still on the grid through the countdown').toEqual(new Set(['0']));
  await expect.poll(async () => Number(await page.locator('#speed').textContent())).toBeGreaterThan(80);
  await page.keyboard.down('s');
  await expect.poll(async () => Number(await page.locator('#speed').textContent())).toBeLessThan(10);
  await page.keyboard.up('s');
  await expect.poll(async () => Number(await page.locator('#speed').textContent())).toBeGreaterThan(80);
  await page.keyboard.press('p');
  await expect(page.locator('#race-status')).toHaveText('PAUSED'); // the key handler runs on the next frame; read distance only once paused
  const distance = await page.locator('#distance').textContent();
  await page.waitForTimeout(250);
  await expect(page.locator('#distance')).toHaveText(distance);
  await page.keyboard.press('p');
  await page.keyboard.press('F2');
  await expect(page.locator('#assist-button')).toHaveAttribute('aria-pressed', 'false');
  await page.reload(); // only the player's own toggle is remembered
  await expect(page.locator('#assist-button')).toHaveAttribute('aria-pressed', 'false');
});

test('real audio output includes UI and countdown cues, then mutes and pauses cleanly', async ({ page }) => {
  await page.addInitScript(measureAudio, true);
  await page.addInitScript(() => localStorage.setItem('skyline-rush-music', 'off'));
  await page.goto('/');
  await page.locator('#settings-button').click();
  await page.locator('#settings-close').click();
  await expect.poll(() => page.evaluate(() => window.audioState?.())).toBe('running');
  await expect.poll(() => page.evaluate(() => window.audioLevel())).toBeLessThan(0.0001);
  await page.evaluate(() => window.armAudioCueMeter());
  await page.getByRole('button', { name: 'Start race', exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.audioCueLevel())).toBeGreaterThan(0.001);
  await expect(page.locator('#race-status')).toHaveText('RACING');
  await page.keyboard.down('w');
  await expect.poll(async () => Number(await page.locator('#speed').textContent())).toBeGreaterThan(90);
  await page.keyboard.press('m');
  await page.locator('#pause-button').click();
  await page.locator('#settings-button').click();
  await expect(audioSwitch(page, 'Sound effects')).toHaveAttribute('aria-checked', 'false');
  await expect(audioSwitch(page, 'Music')).toHaveAttribute('aria-checked', 'false');
  await expect.poll(() => page.evaluate(() => window.audioLevel())).toBeLessThan(0.0001);
  await page.evaluate(() => window.armAudioCueMeter());
  await audioSwitch(page, 'Sound effects').evaluate(button => {
    button.addEventListener('click', () => {
      // Simulate a slow WebGL frame after the real settings handler schedules the short cue.
      const until = performance.now() + 350;
      while (performance.now() < until) { /* block the main thread, leaving audio rendering active */ }
    }, { once: true });
  });
  await audioSwitch(page, 'Sound effects').click();
  await expect(audioSwitch(page, 'Sound effects')).toHaveAttribute('aria-checked', 'true');
  await expect.poll(() => page.evaluate(() => window.audioCueLevel())).toBeGreaterThan(0.001);
  await page.locator('#settings-close').click();
  await expect.poll(() => page.evaluate(() => window.audioLevel())).toBeLessThan(0.0001);
  await page.locator('#settings-button').click();
  await audioSwitch(page, 'Sound effects').click();
  await audioSwitch(page, 'Sound effects').click();
  await expect.poll(() => page.evaluate(() => window.audioLevel())).toBeLessThan(0.0001);
});

test('audio initialization failure leaves the silent game playable and retryable', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    AudioContext.prototype.createBuffer = () => { throw new Error('Audio buffer unavailable'); };
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Start race', exact: true }).click();
  await expect(page.locator('#race-status')).toHaveText('RACING');
  await page.keyboard.down('w');
  await expect.poll(async () => Number(await page.locator('#speed').textContent())).toBeGreaterThan(30);
  await page.locator('#pause-button').click();
  await page.locator('#settings-button').click();
  // A failed engine never turns the player's (default on) choices off; they stay togglable and persist for a later retry.
  for (const [name, key] of [['Sound effects', 'skyline-rush-sound'], ['Music', 'skyline-rush-music']]) {
    await expect(audioSwitch(page, name)).toHaveAttribute('aria-checked', 'true');
    await audioSwitch(page, name).click();
    await expect(audioSwitch(page, name)).toHaveAttribute('aria-checked', 'false');
    await expect.poll(() => stored(page, key)).toBe('off');
    await audioSwitch(page, name).click();
    await expect(audioSwitch(page, name)).toHaveAttribute('aria-checked', 'true');
    await expect.poll(() => stored(page, key)).toBe('on');
  }
  expect(errors).toEqual([]);
});

test('desktop: start, drive, steer, fly, land, pause and restart through real controls', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#lobby-hero-track')).toBeVisible();
  await expect(page.locator('canvas#world')).toBeVisible();
  await expect(page.locator('#settings-button')).toBeVisible();
  const dock = page.locator('#showcase-camera-dock');
  await page.locator('#showcase-camera-next').click();
  await expect(dock).toHaveAttribute('data-view', 'front');
  await page.locator('#showcase-camera-prev').click();
  await expect(dock).toHaveAttribute('data-view', 'drive');
  await page.locator('#intro').evaluate(element => Promise.all(element.getAnimations().map(animation => animation.finished)));
  await saveArtifact(page, { path: 'artifacts/desktop-ready.jpeg', quality: 70 });
  await page.getByRole('button', { name: 'Start race' }).click();
  await expect(page.locator('#race-status')).toHaveText('RACING');
  await page.keyboard.down('w');
  await expect.poll(async () => Number(await page.locator('#speed').textContent())).toBeGreaterThan(90);
  await page.getByRole('button', { name: 'Change camera' }).click();
  await page.getByRole('button', { name: 'Change camera' }).click();
  await page.keyboard.down('a');
  await page.waitForTimeout(250);
  await page.keyboard.up('a');
  await page.keyboard.down('Space');
  await expect(page.locator('#flight-mode')).toHaveText('FLIGHT MODE');
  await expect.poll(async () => parseFloat(await page.locator('#altitude').textContent())).toBeGreaterThan(3);
  await saveArtifact(page, { path: 'artifacts/desktop-flight.jpeg', quality: 70 });
  await page.keyboard.up('Space');
  await expect(page.locator('#flight-mode')).toHaveText('ROAD MODE');
  await expect(page.locator('#altitude')).toHaveText('0.0');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Race paused' })).toBeVisible();
  const distance = await page.locator('#distance').textContent();
  await page.waitForTimeout(300);
  await expect(page.locator('#distance')).toHaveText(distance);
  await page.getByRole('region', { name: 'Race paused' }).getByRole('button', { name: 'Resume race' }).click();
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(page.locator('#race-status')).toHaveText('PAUSED');
  await page.getByRole('region', { name: 'Race paused' }).getByRole('button', { name: 'Resume race' }).click();
  await page.locator('#pause-button').click();
  await page.locator('#again-button').click();
  await expect(page.locator('#speed')).toHaveText('0');
  await expect(page.locator('#fuel-value')).toHaveText('100');
  await expect(page.locator('#race-status')).toHaveText('COUNTDOWN');
  expect(errors).toEqual([]);
});

test.describe('touch landscape', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  test('rotating a phone keeps the driving controls visible', async ({ page }) => {
    await autoOff(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'Start race' }).click();
    await expect(page.locator('#race-status')).toHaveText('RACING');
    await expect(page.getByRole('button', { name: 'Accelerate', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hold to fly', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await expect(page.locator('#countdown')).toBeHidden();
    await saveArtifact(page, { path: 'artifacts/mobile-landscape.jpeg', quality: 70 });
  });
});

test('mobile: responsive layout and pointer controls support simultaneous driving and flight', async ({ page }) => {
  await autoOff(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Start race' })).toBeVisible();
  await page.locator('#intro').evaluate(element => Promise.all(element.getAnimations().map(animation => animation.finished)));
  await saveArtifact(page, { path: 'artifacts/mobile-ready.jpeg', quality: 70 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.getByRole('button', { name: 'Start race' }).click();
  await expect(page.locator('#race-status')).toHaveText('RACING');
  const throttle = page.getByRole('button', { name: 'Accelerate', exact: true });
  const fly = page.getByRole('button', { name: 'Hold to fly', exact: true });
  await throttle.dispatchEvent('pointerdown', { pointerId: 1 });
  await expect.poll(async () => Number(await page.locator('#speed').textContent())).toBeGreaterThan(90);
  await fly.dispatchEvent('pointerdown', { pointerId: 2 });
  await expect(page.locator('#flight-mode')).toHaveText('FLIGHT MODE');
  await saveArtifact(page, { path: 'artifacts/mobile-flight.jpeg', quality: 70 });
  await fly.dispatchEvent('pointercancel', { pointerId: 2 });
  await throttle.dispatchEvent('pointerup', { pointerId: 1 });
  await expect(page.locator('#flight-mode')).toHaveText('ROAD MODE');
  await expect(page.locator('#altitude')).toHaveText('0.0');
});

test('WebGL initialization failure offers an actionable error', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('WebGL');
  await expect(page.getByRole('button', { name: 'Start race' })).toBeDisabled();
});

test('a page preserved for back navigation keeps its renderer, animation and inputs', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('skyline-rush-skip-race-prelude-v1', '1'));
  await gotoHome(page);
  await expect(page.getByRole('button', { name: 'Start race' })).toBeVisible();
  await page.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });
  await page.getByRole('button', { name: 'Start race' }).click();
  await waitForRaceRunning(page);
  await page.keyboard.down('w');
  await expect.poll(async () => Number(await page.locator('#speed').textContent())).toBeGreaterThan(30);
});

gameplayTest('a complete 5 km sprint reaches results, saves a best time and can race again', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(120000));
  await waitForHome(page);
  await toggleSettingsSection(page, 'display');
  await page.locator('#always-skip-race-prelude').check();
  await toggleSettingsSection(page, 'display');
  await page.getByRole('button', { name: 'Start race' }).click();
  await waitForRaceRunning(page);
  await page.keyboard.down('w');
  await expect.poll(async () => Number(await page.locator('#speed').textContent())).toBeGreaterThan(150);
  // Deterministic, dev-only browser fixture: place a stationary vehicle 2.6 m
  // to the side, 6 m ahead. The real physics must recognize a near-miss without a
  // crash, and the UI must report a full-charge close pass. No production test hooks.
  await page.evaluate(() => {
    const race = window.gameplay.race;
    race.player.fuel = 100;
    race.traffic = [{ distance: race.player.distance + 6, x: race.player.x + 2.6, speed: 0, altitude: 0 }];
  });
  await expect(page.locator('#skill-report')).toContainText('CLOSE PASS · CHARGE FULL', { timeout: ciTimeout(15000) });
  expect(await page.evaluate(() => window.gameplay.race.player.nearMisses)).toBeGreaterThan(0);
  await saveArtifact(page, { path: 'artifacts/close-pass-polish.jpeg', quality: 70 });
  // Seed the last 10 m instead of driving 5 km; settle/record/ghost logic is covered in race-results, record-layout and ghost unit tests.
  await page.evaluate(() => {
    const race = window.gameplay.race;
    race.elapsed = Math.max(race.elapsed, 80);
    Object.assign(race.player, { distance: race.length - 10, speed: 60 });
  });
  await expect(page.locator('#race-status')).toHaveText('FINISHED', { timeout: ciTimeout(95000) });
  await page.keyboard.up('w');
  await expect(page.locator('#distance')).toHaveText('5.00');
  await expect(page.locator('#result-stats')).toBeVisible();
  await expect(page.locator('#result-style')).toHaveAttribute('aria-label', /^[1-3] of 3 style stars$/);
  await expect(page.locator('.style-stars svg')).toHaveCount(3);
  const coastRecord = recordTrackId('coast'); // the current ring layout's best/ghost key
  expect(await page.evaluate(id => JSON.parse(localStorage.getItem('skyline-rush-best-tracks'))[id], coastRecord)).toBeGreaterThan(50);
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem('skyline-rush-history')));
  expect(history).toHaveLength(1);
  expect(history[0]).toMatchObject({ track: 'coast', distance: 5000 });
  expect(history[0].time).toBeGreaterThan(50);
  expect(history[0].score).toBeGreaterThan(0);
  const saved = await page.evaluate(id => ({ ghost: JSON.parse(localStorage.getItem('skyline-rush-ghosts'))[id], stars: JSON.parse(localStorage.getItem('skyline-rush-stars')).coast }), coastRecord);
  expect(saved.ghost.time).toBe(history[0].time);
  expect(saved.stars).toBeGreaterThanOrEqual(1);
  await page.getByRole('button', { name: 'Progress', exact: true }).click();
  await expect(page.locator('.history-run')).toHaveCount(1);
  await expect(page.locator('.history-run')).toContainText('BEST');
  await page.getByRole('button', { name: 'Close history' }).click();
  const bests = await page.evaluate(id => ({ perTrack: JSON.parse(localStorage.getItem('skyline-rush-best-tracks'))[id], legacy: localStorage.getItem('skyline-rush-best') }), coastRecord);
  expect(bests.perTrack).toBe(history[0].time);
  expect(bests.legacy, 'a new-layout time never lands in the old-layout Coast best').toBeNull();
  await saveArtifact(page, { path: 'artifacts/race-results.jpeg', quality: 70 });
  await page.getByRole('button', { name: 'Race again' }).click();
  await expect(page.locator('#distance')).toHaveText('0.00');
  await expect(page.locator('#race-status')).toHaveText('COUNTDOWN');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('skyline-rush-history')).length)).toBe(1);
});

gameplayTest('flight HUD explains ascent, descent, touchdown and recharging', async ({ gameplayPage: page }) => {
  gameplayTest.setTimeout(ciTimeout(100_000));
  await waitForHome(page);
  await page.getByRole('button', { name: 'Start race' }).click();
  await waitForRaceRunning(page);
  // No rings or pickups: their charge and MINI BOOST would shift or mask the flight states under test.
  await page.evaluate(() => Object.assign(window.gameplay.race, { rings: [], pickups: [] }));
  await page.keyboard.down('w');
  await expect.poll(async () => Number(await page.locator('#speed').textContent())).toBeGreaterThan(110);
  await page.keyboard.down('Space');
  await expect(page.locator('#flight-state')).toHaveText(/ASCENDING|CRUISE/);
  await expect.poll(async () => Number(await page.locator('#altitude').textContent())).toBeGreaterThan(3);
  await saveArtifact(page, { path: 'artifacts/flight-immersive.jpeg', quality: 70 });
  // Release on the frame that reaches low charge, before the short window closes.
  await page.waitForFunction(() => {
    const charge = Number(document.querySelector('#fuel-value').textContent);
    if (!(charge > 0 && charge < 13)) return false;
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }));
    return true;
  }, null, { polling: 'raf', timeout: ciTimeout(40_000) });
  await expect(page.locator('#flight-state')).toHaveText('DESCENDING');
  expect(await page.locator('#flight-instruction').textContent()).toContain('HOLD SPACE');
  await expect(page.locator('#flight-state')).toHaveText('TOUCHDOWN');
  await expect(page.locator('#flight-state')).toHaveText('READY TO FLY');
  await expect(page.locator('#fuel-caption')).toContainText('RECHARG');
});

test('guardrail collision shows impact feedback and recovers without blocking controls', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('skyline-rush-skip-race-prelude-v1', '1'));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: 'Start race' }).click();
  await waitForRaceRunning(page);
  await page.keyboard.down('w');
  await expect.poll(async () => Number(await page.locator('#speed').textContent())).toBeGreaterThan(110);
  await page.keyboard.down('d');
  await expect(page.locator('#impact-report')).toBeVisible();
  await expect(page.locator('#impact-report')).toContainText('GUARDRAIL');
  await page.keyboard.up('d');
  await saveArtifact(page, { path: 'artifacts/collision-immersive.jpeg', quality: 70 });
  await expect(page.locator('#impact-report')).toBeHidden();
  const speed = Number(await page.locator('#speed').textContent());
  await expect.poll(async () => Number(await page.locator('#speed').textContent())).toBeGreaterThan(speed + 10);
  expect(errors).toEqual([]);
});

test('reduced motion keeps flight instructions while hiding nonessential speed streaks', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Start race' }).click();
  await expect(page.locator('#flight-state')).toBeVisible();
  await expect(page.locator('.speed-streaks')).toHaveCSS('display', 'none');
});

test.describe('tablet touch screen', () => {
  test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true });
  test('thumb clusters grow and lift toward the grip without covering the gauges', async ({ page }) => {
    for (const mode of ['slide', 'buttons']) {
      await useControls(page, { mode, size: 'L' });
      await page.goto('/');
      await page.getByRole('button', { name: 'Start race' }).tap();
      await expect(page.locator('#race-status')).toHaveText('RACING');
      const fly = await page.getByRole('button', { name: 'Hold to fly', exact: true }).boundingBox();
      expect(fly.width, mode).toBeGreaterThanOrEqual(64);
      expect(820 - (fly.y + fly.height), mode).toBeGreaterThanOrEqual(48);
      expect(1180 - (fly.x + fly.width), mode).toBeGreaterThanOrEqual(32);
      const [cluster, gauges] = await Promise.all([page.locator('[data-control="nitro"]').boundingBox(), page.locator('.fuel-stat').boundingBox()]);
      expect(gauges.y + gauges.height, mode).toBeLessThanOrEqual(cluster.y);
    }
  });
});

test.describe('narrow touch screen', () => {
  test.use({ viewport: { width: 320, height: 740 }, hasTouch: true, isMobile: true });
  test('all seven controls remain onscreen with usable touch targets', async ({ page }) => {
    await useControls(page, { mode: 'buttons' });
    await page.goto('/');
    await page.getByRole('button', { name: 'Start race' }).click();
    await expect(page.locator('#race-status')).toHaveText('RACING');
    const touchButtons = page.locator('#touch-controls button[data-control]');
    const raceTools = page.locator('.toolbar :is(#camera-button, #pause-button)');
    await expect(touchButtons).toHaveCount(7);
    await expect(raceTools).toHaveCount(2);
    const bounds = await touchButtons.or(raceTools).evaluateAll(buttons => buttons.map(button => {
      const { left, right, width, height } = button.getBoundingClientRect();
      return { left, right, width, height };
    }));
    expect(bounds).toHaveLength(9);
    for (const bound of bounds) {
      expect(bound.left).toBeGreaterThanOrEqual(0);
      expect(bound.right).toBeLessThanOrEqual(320);
      expect(bound.width).toBeGreaterThanOrEqual(44);
      expect(bound.height).toBeGreaterThanOrEqual(44);
    }
    await saveArtifact(page, { path: 'artifacts/mobile-narrow.jpeg', quality: 70 });
  });
});

test.describe('phone game gestures', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('long press and simultaneous touches stay in the game and release cleanly', async ({ page, context }) => {
    await useControls(page, { mode: 'buttons' });
    // The gesture listeners attach when main.js runs, after page.goto resolves.
    await gotoHome(page);
    // Home's title; the startup screen keeps its own h1 (#startup-title) in the DOM.
    const title = page.locator('#intro-title');
    await expect(title).toHaveCSS('user-select', 'none');
    // The page root too: a long press outside #app must not start a selection or the Copy/Select All menu.
    await expect(page.locator('html')).toHaveCSS('user-select', 'none');
    for (const type of ['contextmenu', 'dragstart', 'selectstart']) {
      expect(await title.evaluate((element, type) => element.dispatchEvent(new Event(type, { bubbles: true, cancelable: true })), type)).toBe(false);
    }
    // iOS shows its long-press magnifier loupe despite user-select: none; holding a control must cancel touchstart.
    for (const selector of ['#touch-controls [data-control="throttle"]', '.touch-pad']) {
      expect(await page.locator(selector).evaluate(element => element.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true })))).toBe(false);
    }
    // Touch starts with AUTO on, which shows the gas as held; turn it off so the gas button reflects only the finger.
    await toggleSettingsSection(page, 'driving');
    const assist = page.locator('#assist-button');
    const onBorder = await assist.evaluate((element) => getComputedStyle(element).borderColor);
    await assist.tap();
    await expect(assist).toHaveAttribute('aria-pressed', 'false');
    // A tap leaves :hover stuck on touch screens; it must not paint OFF with the ON border.
    expect(await assist.evaluate((element) => getComputedStyle(element).borderColor)).not.toBe(onBorder);
    await page.locator('#settings-close').tap();
    await expect(page.locator('#settings-panel')).toBeHidden();
    await page.getByRole('button', { name: 'Start race' }).tap();
    await expect(page.locator('#race-status')).toHaveText('RACING');
    const gas = page.locator('[data-control="throttle"]');
    const left = page.locator('[data-control="left"]');
    const session = await context.newCDPSession(page);
    const point = async (locator, id) => {
      const box = await locator.boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(56);
      return { id, x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    const gasPoint = await point(gas, 1);
    const leftPoint = await point(left, 2);
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [gasPoint] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [gasPoint, leftPoint] });
    await expect(gas).toHaveClass(/is-held/);
    await expect(left).toHaveClass(/is-held/);
    await expect.poll(async () => Number(await page.locator('#speed').textContent())).toBeGreaterThan(30);
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [leftPoint] });
    await expect(left).not.toHaveClass(/is-held/);
    await expect(gas).toHaveClass(/is-held/);
    await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await expect(gas).not.toHaveClass(/is-held/);
    expect(await page.evaluate(() => getSelection().toString())).toBe('');
    expect(await page.evaluate(() => [scrollX, scrollY, visualViewport.scale])).toEqual([0, 0, 1]);
    await saveArtifact(page, { path: 'artifacts/mobile-touch-controls.jpeg', quality: 70 });
    await session.detach();
  });
});

// Real touches: CDP Input.dispatchTouchEvent produces trusted pointer events, which the slide pad and ring/knob mirror listen to.
const touchDriver = async (page, context) => {
  const session = await context.newCDPSession(page);
  return (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
};
const centerOf = async (locator, fy = 0.5) => {
  const box = await locator.boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height * fy };
};
const bank = page => page.evaluate(() => parseFloat(document.querySelector('.flight-director').style.getPropertyValue('--flight-bank')));
const speedOf = async page => Number(await page.locator('#speed').textContent());
const startTouchRace = async page => {
  await page.addInitScript(() => localStorage.setItem('skyline-rush-skip-race-prelude-v1', '1'));
  await gotoHome(page);
  await page.getByRole('button', { name: 'Start race' }).tap();
  await waitForRaceRunning(page);
};
// Touch-down inside the pad, then drag by (dx, dy) in steps; the finger stays down.
const slideFrom = async (send, start, dx, dy) => {
  await send('touchStart', { id: 1, ...start });
  for (let i = 1; i <= 4; i++) await send('touchMove', { id: 1, x: start.x + dx * i / 4, y: start.y + dy * i / 4 });
};
const visibleBounds = page => page.locator('#touch-controls button, .touch-pad, .toolbar .icon-button, .toolbar .controls-button').evaluateAll(elements => elements
  .filter(element => element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden')
  .map(element => {
    const { left, right, top, bottom, width, height } = element.getBoundingClientRect();
    return { name: element.getAttribute('aria-label') ?? element.className, pad: element.classList.contains('touch-pad'), left, right, top, bottom, width, height };
  }));

// Drag 30px right inside the pad, let the bank settle, return |--flight-bank|, then lift the finger (race already running).
const dragBank = async (page, send, lock) => {
  await slideFrom(send, await centerOf(page.locator('.touch-pad'), 0.3), 30, 0);
  await expect.poll(async () => Math.abs(await bank(page))).toBeCloseTo(30 * 5 / lock, 1);
  const value = Math.abs(await bank(page));
  await send('touchEnd');
  return value;
};
const chooseInPanel = async (page, key, value) => {
  await dismissMusicPrompt(page);
  await toggleSettingsSection(page, 'driving');
  await page.locator(`[data-controls="${key}"][value="${value}"]`).check();
  await page.keyboard.press('Escape');
  await expect(page.locator('#controls-panel')).toBeHidden();
};
const savedControls = page => page.evaluate(() => JSON.parse(localStorage.getItem('skyline-rush-controls')));
// The pad stays EDGE_SWIPE_PX off the side edge: a touch starting there is the iOS back/forward swipe, whose
// release WebKit never reports, and it pinned the steering for the rest of the race.
const EDGE_SWIPE_PX = 20;

// These two need a fresh load per size (a corrupt or reset save, then a reload), so an in-page resize would save no boot.
for (const [width, height] of [[390, 844], [320, 740], [844, 390]]) {
  test.describe(`touch controls ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test('Controls panel switches mode, hand and size, persists them and can reset', async ({ page }) => {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const control = page.locator('#touch-controls');
      const choose = (key, value) => page.locator(`[data-controls="${key}"][value="${value}"]`).check();
      const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('skyline-rush-controls')));
      const scale = () => control.evaluate(element => element.style.getPropertyValue('--touch-scale'));
      await page.goto('/');
      await dismissMusicPrompt(page);
      await toggleSettingsSection(page, 'driving');
      await expect(page.locator('#controls-panel')).toBeVisible();
      await expect(control).toHaveAttribute('data-steer-mode', 'slide');
      await expect(control).toHaveAttribute('data-hand', 'left');
      expect(await scale()).toBe('1');
      await expect(page.locator('[data-controls="brakePull"][value="balanced"]')).toBeChecked();
      await choose('brakePull', 'firm');
      await choose('mode', 'buttons');
      await expect(page.locator('[data-controls="brakePull"][value="firm"]')).toBeHidden();
      await expect(control).toHaveAttribute('data-steer-mode', 'buttons');
      await choose('hand', 'right');
      await expect(control).toHaveAttribute('data-hand', 'right');
      await choose('size', 'L');
      expect(await scale()).toBe('1.15');
      await page.locator('[data-controls="opacity"]').fill('0.6');
      await expect.poll(() => control.evaluate(element => element.style.getPropertyValue('--touch-opacity'))).toBe('0.6');
      expect(await stored()).toMatchObject({ mode: 'buttons', hand: 'right', size: 'L', opacity: 0.6, brakePull: 'firm', version: 1 });
      await page.reload();
      await expect(control).toHaveAttribute('data-steer-mode', 'buttons');
      await expect(control).toHaveAttribute('data-hand', 'right');
      expect(await scale()).toBe('1.15');
      await dismissMusicPrompt(page);
      await toggleSettingsSection(page, 'driving');
      await expect(page.locator('[data-controls="mode"][value="buttons"]')).toBeChecked();
      await page.locator('#controls-reset').tap();
      await expect(control).toHaveAttribute('data-steer-mode', 'slide');
      await expect(control).toHaveAttribute('data-hand', 'left');
      expect(await stored()).toMatchObject({ mode: 'slide', hand: 'left', size: 'M', opacity: 0.9, brakePull: 'balanced' });
      await choose('mode', 'buttons');
      await page.keyboard.press('Escape');
      await expect(page.locator('#controls-panel')).toBeHidden();
      await page.getByRole('button', { name: 'Start race' }).tap();
      await expect(page.locator('#race-status')).toHaveText('RACING');
      await expect(page.locator('.touch-pad')).toBeHidden();
      await expect(page.getByRole('button', { name: 'Steer left' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Steer right' })).toBeVisible();
      expect(errors).toEqual([]);
    });

    test('corrupt saved controls fall back to the defaults without crashing', async ({ page }) => {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(() => localStorage.setItem('skyline-rush-controls', '{"mode": buttons'));
      await page.goto('/');
      const control = page.locator('#touch-controls');
      await expect(control).toHaveAttribute('data-steer-mode', 'slide');
      await expect(control).toHaveAttribute('data-hand', 'left');
      expect(await control.evaluate(element => element.style.getPropertyValue('--touch-scale'))).toBe('1');
      await page.getByRole('button', { name: 'Start race' }).tap();
      await expect(page.locator('#race-status')).toHaveText('RACING');
      expect(errors).toEqual([]);
    });
  });
}

// Every other touch-controls test boots once at the first size of its layout class, then resizes the live page
// through the rest (tests/helpers/viewport.js), repeating the same assertions with the size in each message.
for (const sizes of [[[390, 844], [320, 740]], [[844, 390]]]) {
  const [[bootWidth, bootHeight]] = sizes;
  test.describe(`touch controls ${sizes.map(size => size.join('x')).join(' + ')}`, () => {
    test.use({ viewport: { width: bootWidth, height: bootHeight }, hasTouch: true, isMobile: true });
    // A test that boots more than once returns to the boot size before each load.
    const atBootSize = page => page.setViewportSize({ width: bootWidth, height: bootHeight });
    const eachSize = async (page, body) => {
      for (const [width, height] of sizes) {
        await test.step(`${width}x${height}`, async () => {
          await resizeTo(page, width, height);
          await body(width, height, `${width}x${height}`);
        });
      }
    };

    test('slide pad steers by direction, releases straight and brakes on a downward pull', async ({ page, context }) => {
      const send = await touchDriver(page, context);
      await startTouchRace(page);
      const pad = page.locator('.touch-pad');
      const control = page.locator('#touch-controls');
      await expect(control).toHaveAttribute('data-steer-mode', 'slide');
      await eachSize(page, async (width, height, size) => {
        await expect(pad, size).toBeVisible();
        const start = await centerOf(pad, 0.3);
        await slideFrom(send, start, 45, 0);
        await expect.poll(() => bank(page), { message: size }).toBeLessThan(-1); // --flight-bank is -steering * 5deg: right steer is negative
        const [ring, knob] = await Promise.all([page.locator('.pad-ring').boundingBox(), page.locator('.pad-knob').boundingBox()]);
        expect(knob.x + knob.width / 2 - (ring.x + ring.width / 2), size).toBeGreaterThan(30);
        await send('touchEnd');
        await expect.poll(async () => Math.abs(await bank(page)), { message: size }).toBeLessThan(0.5);
        await slideFrom(send, start, -45, 0);
        await expect.poll(() => bank(page), { message: size }).toBeGreaterThan(1);
        await send('touchEnd');
        await expect.poll(async () => Math.abs(await bank(page)), { message: size }).toBeLessThan(0.5);
        await expect(control, size).not.toHaveAttribute('data-pad-brake');
        await expect.poll(() => speedOf(page), { message: size }).toBeGreaterThan(60);
        await slideFrom(send, start, 65, 53);
        await expect(control, size).not.toHaveAttribute('data-pad-brake');
        await send('touchEnd');
        const before = await speedOf(page);
        await slideFrom(send, start, 0, 60);
        await expect(control, size).toHaveAttribute('data-pad-brake', 'true');
        await expect.poll(() => speedOf(page), { message: size }).toBeLessThan(before - 10);
        await send('touchEnd');
        await expect(control, size).not.toHaveAttribute('data-pad-brake');
      });
    });

    test('AUTO accelerator is on by default and the FLY button holds while the finger is down', async ({ page, context }) => {
      const send = await touchDriver(page, context);
      await page.goto('/');
      await expect(page.locator('#assist-button')).toHaveAttribute('aria-pressed', 'true');
      await page.getByRole('button', { name: 'Start race' }).tap();
      await expect(page.locator('#race-status')).toHaveText('RACING');
      await eachSize(page, async (width, height, size) => {
        await expect.poll(() => speedOf(page), { message: size }).toBeGreaterThan(40); // no gas touch: AUTO is accelerating
        const fly = page.getByRole('button', { name: 'Hold to fly', exact: true });
        await send('touchStart', { id: 1, ...await centerOf(fly) });
        await expect(fly, size).toHaveAttribute('aria-pressed', 'true');
        await send('touchEnd');
        await expect(fly, size).toHaveAttribute('aria-pressed', 'false');
      });
    });

    test('slide sensitivity radio changes how far a drag steers', async ({ page, context }) => {
      const send = await touchDriver(page, context);
      const measured = {};
      for (const lock of [40, 80]) {
        await atBootSize(page);
        await page.goto('/');
        await chooseInPanel(page, 'fullLock', lock);
        expect(await savedControls(page)).toMatchObject({ fullLock: lock });
        await page.getByRole('button', { name: 'Start race' }).tap();
        await expect(page.locator('#race-status')).toHaveText('RACING');
        await eachSize(page, async (width, height, size) => { (measured[size] ??= {})[lock] = await dragBank(page, send, lock); });
      }
      for (const [size, bySize] of Object.entries(measured)) {
        expect(bySize[80], `${size} Low still steers`).toBeGreaterThan(0.5);
        expect(bySize[40], size).toBeGreaterThan(bySize[80] * 1.6);
      }
    });

    test('FLY behavior radio switches to toggle', async ({ page, context }) => {
      const send = await touchDriver(page, context);
      await page.goto('/');
      await chooseInPanel(page, 'flyMode', 'toggle');
      expect(await savedControls(page)).toMatchObject({ flyMode: 'toggle' });
      await page.getByRole('button', { name: 'Start race' }).tap();
      await expect(page.locator('#race-status')).toHaveText('RACING');
      await eachSize(page, async (width, height, size) => {
        const fly = page.locator('[data-control="fly"]');
        await expect(fly, size).toHaveAttribute('aria-label', 'Tap to fly');
        const point = await centerOf(fly);
        await send('touchStart', { id: 1, ...point });
        await send('touchEnd');
        await expect(fly, size).toHaveAttribute('aria-pressed', 'true');
        await expect(fly, size).toHaveAttribute('aria-label', 'Tap to land');
        await page.waitForTimeout(300);
        await expect(fly, size).toHaveAttribute('aria-pressed', 'true');
        await send('touchStart', { id: 1, ...point });
        await send('touchEnd');
        await expect(fly, size).toHaveAttribute('aria-pressed', 'false');
        await expect(fly, size).toHaveAttribute('aria-label', 'Tap to fly');
      });
    });

    test('right hand in Buttons mode mirrors the steering buttons', async ({ page }) => {
      await autoOff(page);
      const centerX = async name => {
        const button = name === 'Nitro button' ? page.locator('[data-control="nitro"]') : page.getByRole('button', { name, exact: true });
        const box = await button.boundingBox();
        return box.x + box.width / 2;
      };
      for (const hand of ['left', 'right']) {
        await atBootSize(page);
        await useControls(page, { mode: 'buttons', hand });
        await startTouchRace(page);
        await eachSize(page, async (width, height, size) => {
          await expect(page.locator('.touch-pad'), size).toBeHidden();
          const steer = hand === 'right' ? (x => x > width / 2) : (x => x < width / 2);
          const actions = hand === 'right' ? (x => x < width / 2) : (x => x > width / 2);
          for (const name of ['Steer left', 'Steer right']) expect(steer(await centerX(name)), `${size} ${hand} ${name}`).toBe(true);
          // BRAKE belongs to the opposite thumb, beside the pedals (60dfff91).
          for (const name of ['Accelerate', 'Brake']) expect(actions(await centerX(name)), `${size} ${hand} ${name}`).toBe(true);
          // FLY/BOOST/NITRO sit between steering and pedals and may straddle the midline (landscape centers them; BRAKE now
          // takes the outer column in portrait): they must clear the steering cluster.
          const pad = await page.locator('.touch-steer').boundingBox();
          const clear = hand === 'right' ? (x => x < pad.x) : (x => x > pad.x + pad.width);
          for (const name of ['Hold to fly', 'Hold to boost', 'Nitro button']) expect(clear(await centerX(name)), `${size} ${hand} ${name}`).toBe(true);
        });
      }
    });

    test('one thumb glides between arrows while the other thumb brakes', async ({ page, context }) => {
      const send = await touchDriver(page, context);
      await useControls(page, { mode: 'buttons' });
      await startTouchRace(page);
      const [left, right, brake] = ['Steer left', 'Steer right', 'Brake'].map(name => page.getByRole('button', { name, exact: true }));
      const pressed = () => Promise.all([left, right, brake].map(key => key.getAttribute('aria-pressed')));
      await eachSize(page, async (width, height, size) => {
        const [l, r, b] = await Promise.all([left, right, brake].map(key => centerOf(key)));
        const steer = { id: 1, ...l }, pedal = { id: 2, ...b };
        await send('touchStart', steer);
        await expect.poll(pressed, { message: size }).toEqual(['true', 'false', 'false']);
        await send('touchMove', { ...steer, x: (l.x + r.x) / 2 });
        await expect.poll(pressed, { message: size }).toEqual(['false', 'false', 'false']);
        await send('touchMove', { ...steer, ...r });
        await expect.poll(pressed, { message: size }).toEqual(['false', 'true', 'false']);
        await send('touchStart', { ...steer, ...r }, pedal);
        await expect.poll(pressed, { message: size }).toEqual(['false', 'true', 'true']);
        await send('touchMove', { ...steer, ...l }, pedal);
        await expect.poll(pressed, { message: size }).toEqual(['true', 'false', 'true']);
        await send('touchCancel');
        await expect.poll(pressed, { message: size }).toEqual(['false', 'false', 'false']);
      });
    });

    test('BRAKE is opposite both arrows and follows the steering hand setting', async ({ page }) => {
      await useControls(page, { mode: 'buttons' });
      await startTouchRace(page);
      const box = name => page.getByRole('button', { name, exact: true }).boundingBox();
      const check = async (width, height, size, hand) => {
        const [left, right, brake, fly] = await Promise.all(['Steer left', 'Steer right', 'Brake', 'Hold to fly'].map(box));
        const steerEdge = hand === 'left' ? left.x : width - (right.x + right.width);
        const flyEdge = hand === 'left' ? width - (fly.x + fly.width) : fly.x;
        expect(steerEdge, `${size} steering margin`).toBeGreaterThanOrEqual(24);
        expect(flyEdge, `${size} action margin`).toBeGreaterThanOrEqual(24);
        for (const steer of [left, right]) {
          const gap = hand === 'left' ? brake.x - (steer.x + steer.width) : steer.x - (brake.x + brake.width);
          expect(gap, `${size} BRAKE separation`).toBeGreaterThanOrEqual(6);
        }
        expect(hand === 'left' ? brake.x + brake.width / 2 : width - (brake.x + brake.width / 2), size).toBeGreaterThan(width / 2);
        const brakeEdge = hand === 'left' ? width - (brake.x + brake.width) : brake.x;
        const dock = brakeEdge >= 24 ? '' : JSON.stringify(await page.locator('[data-control="brake"]').evaluate(el => {
          const style = getComputedStyle(el), parent = getComputedStyle(el.parentElement);
          return { phase: document.body.dataset.phase, cls: el.className, rect: el.getBoundingClientRect().toJSON(),
            parent: el.parentElement.getBoundingClientRect().toJSON(), columns: parent.gridTemplateColumns,
            gridColumn: style.gridColumn, justify: style.justifySelf, direction: style.direction,
            margins: [style.marginInlineStart, style.marginInlineEnd], position: style.position, zoom: style.zoom };
        }));
        expect(brakeEdge, `${size} ${hand} brake margin ${dock}`).toBeGreaterThanOrEqual(24);
        expect(brakeEdge, `${size} brake closer to the thumb than FLY`).toBeLessThan(flyEdge);
        expect(brake.width, size).toBeGreaterThanOrEqual(44);
        expect(brake.height, size).toBeGreaterThanOrEqual(44);
      };
      await eachSize(page, (width, height, size) => check(width, height, size, 'left'));
      await page.locator('#pause-button').tap();
      await chooseInPanel(page, 'hand', 'right');
      await page.locator('#resume-button').tap();
      await expect(page.locator('#race-status')).toHaveText('RACING');
      await eachSize(page, (width, height, size) => check(width, height, size, 'right'));
    });

    test('slide pad covers the bottom 45% of the steering half, clear of the edge-swipe zone', async ({ page }) => {
      await startTouchRace(page);
      await eachSize(page, async (width, height, size) => {
        await expect(page.locator('#touch-controls'), size).toHaveAttribute('data-hand', 'left');
        const box = await page.locator('.touch-pad').boundingBox();
        expect(Math.abs(box.height - height * 0.45), `${size} height`).toBeLessThanOrEqual(2);
        expect(Math.abs(box.y + box.height - height), `${size} bottom`).toBeLessThanOrEqual(2);
        expect(Math.abs(box.x - EDGE_SWIPE_PX), `${size} edge`).toBeLessThanOrEqual(1);
        expect(box.x + box.width, `${size} half`).toBeLessThanOrEqual(width / 2);
      });
    });

    test('handedness right mirrors the pad and the action buttons', async ({ page }) => {
      await autoOff(page);
      const actionCenters = async () => Object.fromEntries(await Promise.all(['Hold to fly', 'Hold to boost', 'Accelerate'].map(async name => {
        const box = await page.getByRole('button', { name, exact: true }).boundingBox();
        return [name, box.x + box.width / 2];
      })));
      for (const hand of ['left', 'right']) {
        await atBootSize(page);
        await useControls(page, { hand });
        await startTouchRace(page);
        await eachSize(page, async (width, height, size) => {
          await expect(page.locator('#touch-controls'), size).toHaveAttribute('data-hand', hand);
          const box = await page.locator('.touch-pad').boundingBox();
          if (hand === 'right') {
            expect(box.x, `${size} pad`).toBeGreaterThanOrEqual(width / 2 - 1);
            expect(Math.abs(box.x + box.width - (width - EDGE_SWIPE_PX)), `${size} pad edge`).toBeLessThanOrEqual(1);
          } else {
            expect(Math.abs(box.x - EDGE_SWIPE_PX), `${size} pad edge`).toBeLessThanOrEqual(1);
            expect(box.x + box.width, `${size} pad half`).toBeLessThanOrEqual(width / 2);
          }
          for (const [name, x] of Object.entries(await actionCenters())) {
            if (hand === 'right') expect(x, `${size} ${hand} ${name}`).toBeLessThan(width / 2);
            else expect(x, `${size} ${hand} ${name}`).toBeGreaterThan(width / 2);
          }
        });
      }
    });

    for (const mode of ['slide', 'buttons']) {
      test(`${mode} mode: every visible control stays onscreen with a 44px touch target`, async ({ page }) => {
        test.setTimeout(90000 * slow);
        await autoOff(page);
        // Isolate driving layout from the opt-in film; its handoff has its own tests.
        await page.addInitScript(() => localStorage.setItem('skyline-rush-skip-race-prelude-v1', '1'));
        for (const touchSize of ['M', 'L']) {
          await atBootSize(page);
          await useControls(page, { mode, size: touchSize });
          await page.goto('/');
          await page.getByRole('button', { name: 'Start race' }).tap();
          await expect(page.locator('#race-status')).toHaveText('RACING', { timeout: ciTimeout(20000) });
          await eachSize(page, async (width, height, size) => {
            const bounds = await visibleBounds(page);
            // Toolbar buttons (7f1eddc0 put Reset vehicle beside Pause once racing) keep the onscreen/44px checks below.
            const touchButtons = bounds.filter(bound => !bound.pad && !/Auto|Audio|camera|Pause|Restart|Reset vehicle|Controls/i.test(bound.name));
            // The HUD owns NITRO's accessible state label; geometry checks should not depend on charge timing.
            const names = touchButtons.map(bound => bound.name.replace(/^NITRO .+$/, 'NITRO')).sort();
            expect(names, `${size} ${mode} ${touchSize}`).toEqual((mode === 'slide'
              ? ['Accelerate', 'NITRO', 'Hold to boost', 'Hold to fly']
              : ['Accelerate', 'NITRO', 'Brake', 'Hold to boost', 'Hold to fly', 'Steer left', 'Steer right']).sort());
            expect(bounds.some(bound => bound.pad), `${size} ${mode} ${touchSize} pad`).toBe(mode === 'slide');
            for (const bound of bounds) {
              const label = `${size} ${mode} ${touchSize} ${bound.name}`;
              expect(bound.left, label).toBeGreaterThanOrEqual(0);
              expect(bound.top, label).toBeGreaterThanOrEqual(0);
              expect(bound.right, label).toBeLessThanOrEqual(width);
              expect(bound.bottom, label).toBeLessThanOrEqual(height);
              if (!bound.pad) {
                expect(bound.width, label).toBeGreaterThanOrEqual(44);
                expect(bound.height, label).toBeGreaterThanOrEqual(44);
              }
            }
          });
        }
      });
    }
  });
}
