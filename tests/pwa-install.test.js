import test from 'node:test';
import assert from 'node:assert/strict';
import { createInstallOffer, installGuide, INSTALL_DISMISS_MS } from '../src/pwa-install.ts';

const android = { ua: 'Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile Safari/537.36', platform: 'Linux armv8l', touchPoints: 5 };
const ios = { ua: 'Mozilla/5.0 (iPhone) AppleWebKit Safari/604.1', platform: 'iPhone', touchPoints: 5 };
const ipad = { ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit Safari/605.1', platform: 'MacIntel', touchPoints: 5 };
const desktop = { ua: 'Mozilla/5.0 (Macintosh) Chrome/131.0 Safari/537.36', platform: 'MacIntel', touchPoints: 0 };
const storage = () => { const values = new Map(); return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) }; };

test('guidance distinguishes iPhone, desktop-UA iPad, Android, supported desktop and unsupported browser', () => {
  assert.equal(installGuide(ios), 'ios');
  assert.equal(installGuide(ipad), 'ios');
  assert.equal(installGuide(android), 'android');
  assert.equal(installGuide(desktop), 'desktop');
  assert.equal(installGuide({ ...desktop, ua: 'Firefox/132.0' }), 'unsupported');
});

test('capture holds one native prompt without automatically calling it; user click consumes it once', async () => {
  const offer = createInstallOffer({ guide: 'android', readInstalled: () => false, storage: storage() });
  let prevented = 0, calls = 0;
  offer.capture({ preventDefault: () => prevented++, prompt: async () => { calls++; }, userChoice: Promise.resolve({ outcome: 'accepted' }) });
  assert.equal(prevented, 1);
  assert.equal(calls, 0);
  assert.equal(offer.mode(), 'native');
  assert.equal(await offer.install(), 'accepted');
  assert.equal(await offer.install(), 'unavailable');
  assert.equal(calls, 1);
  assert.equal(offer.mode(), null);
});

test('dismissal survives reload for exactly 72 hours; manual guide remains available', async () => {
  const shared = storage();
  let now = 10_000;
  const make = () => createInstallOffer({ guide: 'ios', readInstalled: () => false, storage: shared, now: () => now });
  const first = make();
  assert.equal(first.canOffer(), true);
  first.dismiss();
  const next = make();
  assert.equal(next.canOffer(), false);
  assert.equal(next.mode(), 'ios');
  const threeDays = 72 * 60 * 60 * 1000;
  now += threeDays - 1;
  assert.equal(make().canOffer(), false);
  now += 1;
  assert.equal(make().canOffer(), true);
  assert.equal(INSTALL_DISMISS_MS, threeDays);
});

test('already installed or native shell always suppress and release captured event', () => {
  let installed = false;
  const offer = createInstallOffer({ guide: 'ios', readInstalled: () => installed });
  let prevented = 0;
  const event = { preventDefault: () => prevented++, prompt: async () => {}, userChoice: Promise.resolve({ outcome: 'accepted' }) };
  offer.capture(event);
  installed = true; offer.checkInstalled();
  assert.equal(offer.mode(), null);
  assert.equal(offer.canOffer(), false);
  const native = createInstallOffer({ guide: 'ios', readInstalled: () => false, disabled: true });
  native.capture(event);
  assert.equal(prevented, 1);
  assert.equal(native.mode(), null);
});

test('browser declining or throwing consumes the one-shot event without setting a cooldown; storage denial is safe', async () => {
  const denied = { getItem() { throw Error('blocked') }, setItem() { throw Error('blocked') } };
  const offer = createInstallOffer({ guide: 'desktop', readInstalled: () => false, storage: denied });
  offer.capture({ preventDefault() {}, prompt: async () => { throw Error('blocked') }, userChoice: Promise.resolve({ outcome: 'dismissed' }) });
  assert.equal(await offer.install(), 'dismissed');
  assert.equal(offer.canOffer(), true);
  assert.equal(offer.mode(), 'desktop');
});

for (const refusal of ['AbortError', 'NotAllowedError']) test('modern install is preferred, uses zero arguments synchronously and never retries after ' + refusal, async () => {
  let nativeCalls = 0, legacyCalls = 0, argc = -1;
  const offer = createInstallOffer({ guide: 'desktop', readInstalled: () => false, storage: storage(),
    webInstall: (...args) => { nativeCalls++; argc = args.length; return Promise.reject(new DOMException('Cancelled', refusal)); } });
  offer.capture({ preventDefault() {}, prompt: async () => { legacyCalls++; }, userChoice: Promise.resolve({ outcome: 'accepted' }) });
  const pending = offer.install();
  assert.equal(nativeCalls, 1);
  assert.equal(argc, 0);
  assert.equal(await pending, 'dismissed');
  assert.equal(legacyCalls, 0);
  assert.equal(offer.canOffer(), true);
  assert.equal(offer.mode(), 'native');
});

test('modern accepted or opened resolves once; native and installed contexts cannot start it', async () => {
  let calls = 0;
  const make = disabled => createInstallOffer({ guide: null, readInstalled: () => false, disabled, webInstall: async () => { calls++; } });
  const offer = make(false);
  assert.equal(offer.mode(), 'native');
  assert.equal(await offer.install(), 'accepted');
  assert.equal(await offer.install(), 'unavailable');
  assert.equal(await make(true).install(), 'unavailable');
  assert.equal(calls, 1);
});

test('manual guidance covers Firefox Android, Windows and unsupported macOS/Linux, common Chromium browsers', () => {
  assert.equal(installGuide({ ...android, ua: 'Android 14; Firefox/140.0' }), 'firefox-android');
  assert.equal(installGuide({ ...desktop, platform:'Win32', ua:'Windows NT 10.0; Firefox/143.0' }), 'firefox-windows');
  assert.equal(installGuide({ ...desktop, platform:'Win32', ua:'Windows NT 10.0; Firefox/142.0' }), 'unsupported');
  assert.equal(installGuide({ ...desktop, ua:'Macintosh; Firefox/150.0' }), 'unsupported');
  assert.equal(installGuide({ ...desktop, platform:'Linux x86_64', ua:'X11; Linux x86_64; Firefox/150.0' }), 'unsupported');
  for (const ua of ['Android; SamsungBrowser/25.0', 'Android; OPR/80.0', 'Android; Vivaldi/7.0', 'Android; Brave/1.8']) assert.equal(installGuide({ ...android, ua }), 'android');
});

test('a non-denial Web Install failure preserves a captured native offer for a later deliberate tap', async () => {
  let modern = 0, legacy = 0;
  const offer = createInstallOffer({ guide: 'android', readInstalled: () => false,
    webInstall: async () => { modern++; throw new DOMException('Unavailable', 'NotSupportedError'); } });
  offer.capture({ preventDefault() {}, prompt: async () => { legacy++; }, userChoice: Promise.resolve({ outcome: 'accepted' }) });
  assert.equal(await offer.install(), 'unavailable');
  assert.equal(modern, 1);
  assert.equal(legacy, 0);
  assert.equal(offer.mode(), 'native');
  assert.equal(await offer.install(), 'accepted');
  assert.equal(legacy, 1);
  assert.equal(modern, 1);
});

test('a failed modern method without a retained event becomes manual guidance until a late native offer', async () => {
  let calls = 0;
  const offer = createInstallOffer({ guide: 'desktop', readInstalled: () => false,
    webInstall: async () => { calls++; throw new DOMException('Unavailable', 'NotSupportedError'); } });
  assert.equal(await offer.install(), 'unavailable');
  assert.equal(offer.mode(), 'desktop');
  offer.capture({ preventDefault() {}, prompt: async () => { calls++; }, userChoice: Promise.resolve({ outcome: 'accepted' }) });
  assert.equal(offer.mode(), 'native');
  assert.equal(calls, 1);
  assert.equal(await offer.install(), 'accepted');
  assert.equal(calls, 2);
});


test('native cancellation does not write cooldown; a fresh event requires a deliberate click', async () => {
  const saved = storage();
  const offer = createInstallOffer({ guide: 'desktop', readInstalled: () => false, storage: saved });
  let calls = 0;
  const capture = outcome => offer.capture({ preventDefault() {}, prompt: async () => { calls++; }, userChoice: Promise.resolve({ outcome }) });
  capture('dismissed');
  assert.equal(await offer.install(), 'dismissed');
  assert.equal(saved.getItem('skyline-rush-install-dismissed-until'), null);
  assert.equal(offer.mode(), 'desktop');
  assert.equal(await offer.install(), 'unavailable');
  assert.equal(calls, 1);
  capture('accepted');
  assert.equal(calls, 1);
  assert.equal(await offer.install(), 'accepted');
  assert.equal(offer.mode(), null);
  assert.equal(calls, 2);
});

test('a native-only browser can still display guidance after the single-use offer is declined', async () => {
  const offer = createInstallOffer({ guide: null, readInstalled: () => false });
  offer.capture({ preventDefault() {}, prompt: async () => {}, userChoice: Promise.resolve({ outcome: 'dismissed' }) });
  assert.equal(await offer.install(), 'dismissed');
  assert.equal(offer.mode(), 'unsupported');
  assert.equal(offer.canOffer(), false);
});


test('explicit cancellation persists 3, 7, then 30 day snoozes across reloads', () => {
  const shared = storage();
  let now = 1000;
  const make = () => createInstallOffer({ guide: 'desktop', readInstalled: () => false, storage: shared, now: () => now });
  for (const days of [3, 7, 30, 30]) {
    make().dismiss();
    assert.equal(Number(shared.getItem('skyline-rush-install-dismissed-until')), now + days * 86400000);
    now += days * 86400000 - 1;
    assert.equal(make().canOffer(), false);
    assert.equal(make().mode(), 'desktop'); // manual entry has no cooldown
    now += 1;
    assert.equal(make().canOffer(), true);
  }
});

test('old expiry remains effective without a previous dismissal count', () => {
  const shared = storage();
  shared.setItem('skyline-rush-install-dismissed-until', '50000');
  const offer = createInstallOffer({ guide: 'desktop', readInstalled: () => false, storage: shared, now: () => 1000 });
  assert.equal(offer.canOffer(), false);
  assert.equal(offer.mode(), 'desktop');
  offer.dismiss();
  assert.equal(Number(shared.getItem('skyline-rush-install-dismissed-until')), 1000 + 3 * 86400000);
});

test('browser refusal leaves count and current expiry unchanged; acceptance snoozes 30 days without a count increment', async () => {
  const shared = storage();
  let now = 1000;
  const make = () => createInstallOffer({ guide: 'desktop', readInstalled: () => false, storage: shared, now: () => now });
  make().dismiss();
  const one = make();
  one.capture({ preventDefault() {}, prompt: async () => {}, userChoice: Promise.resolve({ outcome: 'dismissed' }) });
  await one.install();
  assert.equal(Number(shared.getItem('skyline-rush-install-dismissed-until')), now + 3 * 86400000);
  one.capture({ preventDefault() {}, prompt: async () => {}, userChoice: Promise.resolve({ outcome: 'accepted' }) });
  await one.install();
  assert.equal(one.mode(), null);
  assert.equal(Number(shared.getItem('skyline-rush-install-dismissed-until')), now + 30 * 86400000);
  now += 30 * 86400000;
  assert.equal(make().mode(), 'desktop'); // reinstall/uninstall cannot be persisted as a permanent fact
  make().dismiss();
  assert.equal(Number(shared.getItem('skyline-rush-install-dismissed-until')), now + 7 * 86400000);
});

test('appinstalled and modern success both set a 30-day expiry without recording a dismissal', async () => {
  for (const external of [false, true]) {
    const shared = storage();
    const now = 1000;
    const offer = createInstallOffer({ guide: 'desktop', readInstalled: () => false, storage: shared, now: () => now, webInstall: async () => {} });
    if (external) offer.installed();
    else await offer.install();
    assert.equal(offer.mode(), null);
    assert.equal(shared.getItem('skyline-rush-install-dismiss-count'), null);
    assert.equal(Number(shared.getItem('skyline-rush-install-dismissed-until')), now + 30 * 86400000);
  }
});

test('duplicate calls for a closed invitation do not count again; a deliberate reopen resets the guard', () => {
  const shared = storage();
  const offer = createInstallOffer({ guide: 'desktop', readInstalled: () => false, storage: shared, now: () => 1000 });
  offer.dismiss();
  offer.dismiss();
  assert.equal(shared.getItem('skyline-rush-install-dismiss-count'), '1');
  offer.beginInvitation();
  offer.dismiss();
  assert.equal(shared.getItem('skyline-rush-install-dismiss-count'), '2');
});

test('game dismiss cannot count during a browser installation attempt', async () => {
  const shared = storage();
  let finish;
  const offer = createInstallOffer({ guide: 'desktop', readInstalled: () => false, storage: shared, now: () => 1000,
    webInstall: () => new Promise((_resolve, reject) => { finish = reject; }) });
  const installation = offer.install();
  offer.dismiss();
  assert.equal(shared.getItem('skyline-rush-install-dismiss-count'), null);
  finish(new DOMException('Cancelled', 'AbortError'));
  await installation;
  offer.dismiss();
  assert.equal(shared.getItem('skyline-rush-install-dismiss-count'), '1');
});
