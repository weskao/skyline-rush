export type InstallGuide = 'ios' | 'android' | 'desktop' | 'mac' | 'firefox-android' | 'firefox-windows' | 'unsupported';
export type InstallMode = InstallGuide | 'native';
const DAY_MS = 24 * 60 * 60 * 1000;
export const INSTALL_DISMISS_MS = 3 * DAY_MS;
const DISMISS_DELAYS = [INSTALL_DISMISS_MS, 7 * DAY_MS, 30 * DAY_MS] as const;
const INSTALL_SUCCESS_MS = 30 * DAY_MS;
const DISMISS_KEY = 'skyline-rush-install-dismissed-until';
const DISMISS_COUNT_KEY = 'skyline-rush-install-dismiss-count';

interface BrowserInfo { ua: string; platform: string; touchPoints: number }
interface InstallEvent {
  preventDefault(): void;
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function installGuide({ ua, platform, touchPoints }: BrowserInfo): InstallGuide | null {
  if (/iPhone|iPad|iPod/i.test(ua) || platform === 'MacIntel' && touchPoints > 1) return 'ios';
  const chromium = /Chrome\/|Chromium\/|EdgA?\/|SamsungBrowser\/|OPR\/|Opera\/|Vivaldi\/|Brave\//i.test(ua);
  if (/Android/i.test(ua)) return /Firefox\//i.test(ua) ? 'firefox-android' : chromium ? 'android' : null;
  const firefox = /Firefox\/(\d+)/i.exec(ua);
  if (firefox) return /Win/i.test(ua + platform) && Number(firefox[1]) >= 143 ? 'firefox-windows' : 'unsupported';
  if (chromium) return 'desktop';
  if (/Macintosh|MacIntel/i.test(ua + platform) && /Safari\//i.test(ua) && /Version\/(1[7-9]|[2-9]\d)\./.test(ua)) return 'mac';
  return null;
}

export function createInstallOffer(options: {
  guide: InstallGuide | null;
  readInstalled: () => boolean;
  disabled?: boolean;
  webInstall?: () => Promise<unknown>;
  storage?: Pick<Storage, 'getItem' | 'setItem'>;
  now?: () => number;
}) {
  const now = options.now ?? Date.now;
  let deferred: InstallEvent | null = null;
  let webInstall = options.webInstall;
  let guide = options.guide ?? (webInstall ? 'unsupported' : null);
  let installed = false, installing = false, dismissedUntil = 0, dismissalCount = 0;
  let dismissalRecorded = false;
  try {
    const expiry = Number(options.storage?.getItem(DISMISS_KEY));
    const count = Number(options.storage?.getItem(DISMISS_COUNT_KEY));
    dismissedUntil = Number.isFinite(expiry) && expiry > 0 ? expiry : 0;
    dismissalCount = Number.isInteger(count) && count > 0 ? Math.min(3, count) : 0;
  } catch { /* Private browsing. */ }
  const listeners = new Set<() => void>();
  const emit = () => { for (const listener of listeners) listener(); };
  const unavailable = () => options.disabled || installed || options.readInstalled();
  const mode = (): InstallMode | null => unavailable() ? null : webInstall || deferred ? 'native' : guide;
  const snooze = (duration: number) => {
    dismissedUntil = Math.max(dismissedUntil, now() + duration);
    try { options.storage?.setItem(DISMISS_KEY, String(dismissedUntil)); } catch { /* Session snooze still works. */ }
    emit();
  };
  const dismiss = () => {
    if (unavailable() || installing || dismissalRecorded) return;
    dismissalRecorded = true;
    dismissalCount = Math.min(DISMISS_DELAYS.length, dismissalCount + 1);
    try { options.storage?.setItem(DISMISS_COUNT_KEY, String(dismissalCount)); } catch { /* Session count still works. */ }
    snooze(DISMISS_DELAYS[dismissalCount - 1]!);
  };
  const finishInstall = () => {
    if (installed) return;
    installed = true;
    deferred = null;
    snooze(INSTALL_SUCCESS_MS);
  };
  return {
    mode,
    guide: () => guide,
    // A native event is reliable. Automatic browser-menu guides are limited to platforms without that event.
    canOffer: () => Boolean(mode() && (webInstall || deferred || guide && guide !== 'unsupported') && !installing && now() >= dismissedUntil),
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    capture(event: InstallEvent) {
      if (unavailable()) return;
      event.preventDefault();
      deferred = event;
      guide ??= 'unsupported';
      emit();
    },
    checkInstalled() { if (unavailable()) deferred = null; emit(); },
    installed: finishInstall,
    beginInvitation() { if (!installing) dismissalRecorded = false; },
    dismiss,
    async install(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
      if (unavailable() || (!webInstall && !deferred) || installing) return 'unavailable';
      const event = deferred;
      const modern = webInstall;
      if (!modern) deferred = null;
      installing = true;
      // Keep the trusted click's transient activation: no async work before the browser method.
      try {
        if (modern) {
          // Resolution means installed OR opened; never announce which occurred.
          await modern();
          finishInstall(); // Suppress future hints, not permanent installation state.
          return 'accepted';
        }
        await event!.prompt();
        const { outcome } = await event!.userChoice;
        if (outcome === 'accepted') finishInstall();
        return outcome;
      } catch (error) {
        // Abort/denial is an expected choice. Do not try a second browser prompt.
        if (modern && !['AbortError', 'NotAllowedError', 'SecurityError'].includes((error as { name?: string })?.name ?? '')) {
          // The failed API may consume activation. Keep a legacy event for a new deliberate click.
          webInstall = undefined;
          return 'unavailable';
        }
        // A refusal leaves the game dialog open; retain any unused legacy event.
        return 'dismissed';
      } finally { installing = false; emit(); }
    },
  };
}

let offer: ReturnType<typeof createInstallOffer> | undefined;
export function installOffer() {
  if (offer) return offer;
  const nav = navigator as Navigator & { standalone?: boolean; install?: () => Promise<unknown> };
  const display = matchMedia('(display-mode: standalone)');
  const fullscreen = matchMedia('(display-mode: fullscreen)');
  const minimal = matchMedia('(display-mode: minimal-ui)');
  let storage: Storage | undefined;
  try { storage = localStorage; } catch { /* Optional. */ }
  offer = createInstallOffer({
    guide: installGuide({ ua: nav.userAgent, platform: nav.platform, touchPoints: nav.maxTouchPoints }),
    readInstalled: () => display.matches || fullscreen.matches || minimal.matches || nav.standalone === true,
    disabled: !window.isSecureContext || location.protocol === 'file:' || /Electron\//.test(nav.userAgent),
    storage,
    webInstall: window.isSecureContext && typeof nav.install === 'function' ? () => nav.install!() : undefined,
  });
  window.addEventListener('beforeinstallprompt', event => offer!.capture(event as unknown as InstallEvent));
  window.addEventListener('appinstalled', () => offer!.installed());
  for (const query of [display, fullscreen, minimal]) query.addEventListener('change', () => offer!.checkInstalled());
  return offer;
}
