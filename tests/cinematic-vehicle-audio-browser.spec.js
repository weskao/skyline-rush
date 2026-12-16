import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { replaceFrameHook } from './helpers/film-probe.js';
import { OPENING } from '../src/cinematic-shots.ts';
import { ciTimeout } from './helpers/ci.js';

test.use({ startupSeen: false, cinematicSeen: false });

test('the first-visit opening plays the drawn driving and flight sounds on the existing Web Audio graph', async ({ page, gameplayURL }, info) => {
  test.setTimeout(ciTimeout(120_000));
  const shotMs = (id, offset) => {
    const index = OPENING.findIndex(shot => shot.id === id);
    return OPENING.slice(0, index).reduce((ms, shot) => ms + shot.ms, offset);
  };
  const hit = id => OPENING.find(shot => shot.id === id).impact[0].at;
  // Hold only the ordinary film clock. Every sampled shot follows the real WebGL submit and native SFX path.
  await page.route(url => url.pathname === '/src/cinematic-opening-clock.ts', async route => {
    const response = await route.fetch(), source = await response.text();
    const at = 'at(now) {', watchdog = 'remaining(now) {';
    await route.fulfill({ response, body: replaceFrameHook(
      replaceFrameHook(source, at, at + ' return previous + window.openingAudioTestElapsed;'),
      watchdog, watchdog + ' now = started + window.openingAudioTestElapsed;') });
  });
  await page.addInitScript(() => {
    if (!/^https?:$/.test(location.protocol)) return;
    window.openingAudioTestElapsed = 0;
    localStorage.setItem('skyline-rush-sound', 'on');
    localStorage.setItem('skyline-rush-music', 'off');
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', enabled: true, comfortable: false }));
    const events = window.openingVehicleAudio = [], links = new WeakMap(), params = new WeakMap(), startValues = new WeakMap();
    const connect = AudioNode.prototype.connect, target = AudioParam.prototype.setTargetAtTime, startValue = AudioParam.prototype.setValueAtTime;
    AudioNode.prototype.connect = function (next, ...rest) { links.set(this, next); return connect.call(this, next, ...rest); };
    const note = (layer, value) => {
      const venue = document.querySelector('#world')?.dataset.openingVenue;
      const opening = !!document.querySelector('#cinematic-opening[open]');
      if (opening || layer === 'engine' || layer === 'thrust') events.push({ layer, value, venue, opening, elapsed: window.openingAudioTestElapsed });
    };
    AudioParam.prototype.setTargetAtTime = function (value, ...rest) {
      const layer = params.get(this);
      if (layer) note(layer, value);
      return target.call(this, value, ...rest);
    };
    AudioParam.prototype.setValueAtTime = function (value, ...rest) {
      startValues.set(this, value);
      return startValue.call(this, value, ...rest);
    };
    const oscillator = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      if (!args.length && this.type === 'sawtooth') {
        params.set(links.get(links.get(this)).gain, 'engine');
        params.set(this.frequency, 'rpm');
      } else if (this.type === 'sine') {
        const frequency = startValues.get(this.frequency);
        if ([95, 260, 75].includes(frequency)) note('cue', frequency);
      }
      return oscillator.apply(this, args);
    };
    const buffer = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop && !args.length) {
        const filter = links.get(this), name = { 950: 'thrust', 400: 'wind', 2300: 'skid' }[filter?.frequency?.value];
        if (name) params.set(links.get(filter).gain, name);
      }
      return buffer.apply(this, args);
    };
  });

  await page.goto(gameplayURL);
  await page.getByRole('button', { name: 'Enter game', exact: true }).click();
  const overlay = page.locator('#cinematic-opening');
  await expect(overlay).toBeVisible({ timeout: ciTimeout(16_000) });
  const read = () => page.evaluate(() => window.openingVehicleAudio);
  const seek = async (shot, offset, layer, verify) => {
    const elapsed = shotMs(shot, offset);
    await page.evaluate(value => { window.openingAudioTestElapsed = value; }, elapsed);
    await expect(overlay).toHaveAttribute('data-shot', shot, { timeout: ciTimeout(16_000) });
    await expect.poll(async () => (await read()).some(event => event.elapsed === elapsed && event.layer === layer && verify(event)),
      { timeout: ciTimeout(16_000) }).toBe(true);
  };
  try {
    await seek('05-launch', 320, 'engine', event => event.venue === 'tokyo' && event.value > 0);
    await seek('08-nitro', hit('08-nitro') + 80, 'cue', event => event.venue === 'tokyo' && event.value === 95);
    await seek('08b-boost', hit('08b-boost') + 80, 'cue', event => event.venue === 'tokyo' && event.value === 95);
    await seek('09-rocket-flight', hit('09-rocket-flight') + 360, 'cue', event => event.venue === 'coast' && event.value === 260);
    const flying = await read();
    // Takeoff may inherit the same audible thrust target from the preceding boost; do not require a duplicate write.
    expect(flying.filter(event => event.layer === 'thrust').at(-1)?.value).toBeGreaterThan(0);
    expect(flying.some(event => event.venue === 'coast' && event.layer === 'wind' && event.value > 0)).toBe(true);
    await seek('10-skyline-reveal', hit('10-skyline-reveal') - 350, 'thrust', event => event.venue === 'coast' && event.value === 0);
    await seek('10-skyline-reveal', hit('10-skyline-reveal') + 80, 'cue', event => event.venue === 'coast' && event.value === 75);
    await seek('12-main-menu', 350, 'engine', event => event.venue === 'home' && event.value > 0);
    await page.keyboard.press('Escape');
    await expect(overlay).toBeHidden();
    const stopped = await read();
    expect(stopped.filter(event => event.layer === 'engine').at(-1)?.value).toBe(0);
    expect(stopped.filter(event => event.layer === 'thrust').at(-1)?.value).toBe(0);
  } finally {
    if (!page.isClosed()) {
      await info.attach('opening-native-audio-schedule.json', { body: JSON.stringify(await read()), contentType: 'application/json' });
    }
  }
});
