export type InstallGuide = 'ios' | 'android' | 'desktop' | 'mac';
export type InstallMode = InstallGuide | 'native';
export const INSTALL_DISMISS_MS = 7 * 24 * 60 * 60 * 1000;
const DISMISS_KEY = 'skyline-rush-install-dismissed-until';

interface BrowserInfo { ua: string; platform: string; touchPoints: number }
interface InstallEvent {
  preventDefault(): void;
  prompt(): Promise<unknown>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function installGuide({ ua, platform, touchPoints }: BrowserInfo): InstallGuide | null {
  if (/iPhone|iPad|iPod/i.test(ua) || platform === 'MacIntel' && touchPoints > 1) return 'ios';
  if (/Android/i.test(ua)) return /Chrome\/|EdgA\/|SamsungBrowser\//i.test(ua) ? 'android' : null;
  if (/Chrome\/|Edg\//i.test(ua)) return 'desktop';
  if (/Macintosh|MacIntel/i.test(ua + platform) && /Safari\//i.test(ua) && /Version\/(1[7-9]|[2-9]\d)\./.test(ua)) return 'mac';
  return null;
}

export function createInstallOffer(options: {
  guide: InstallGuide | null;
  readInstalled: () => boolean;
  disabled?: boolean;
  storage?: Pick<Storage, 'getItem' | 'setItem'>;
  now?: () => number;
}) {
  const now = options.now ?? Date.now;
  let deferred: InstallEvent | null = null;
  let installed = false, installing = false, dismissedUntil = 0;
  try { dismissedUntil = Number(options.storage?.getItem(DISMISS_KEY)) || 0; } catch { /* Private browsing. */ }
  const listeners = new Set<() => void>();
  const emit = () => { for (const listener of listeners) listener(); };
  const unavailable = () => options.disabled || installed || options.readInstalled();
  const mode = (): InstallMode | null => unavailable() ? null : deferred ? 'native' : options.guide;
  const dismiss = () => {
    dismissedUntil = now() + INSTALL_DISMISS_MS;
    try { options.storage?.setItem(DISMISS_KEY, String(dismissedUntil)); } catch { /* Session dismissal still works. */ }
    emit();
  };
  return {
    mode,
    // A native event is reliable. Automatic browser-menu guides are limited to platforms without that event.
    canOffer: () => Boolean(mode() && (deferred || options.guide === 'ios' || options.guide === 'mac') && !installing && now() >= dismissedUntil),
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    capture(event: InstallEvent) {
      if (unavailable()) return;
      event.preventDefault();
      deferred = event;
      emit();
    },
    checkInstalled() { if (unavailable()) deferred = null; emit(); },
    installed() { installed = true; deferred = null; emit(); },
    dismiss,
    async install(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
      if (unavailable() || !deferred || installing) return 'unavailable';
      const event = deferred;
      deferred = null;
      installing = true;
      // Keep the trusted click's transient activation: no async work before the browser method.
      try {
        await event.prompt();
        const { outcome } = await event.userChoice;
        if (outcome === 'accepted') installed = true;
        else dismiss();
        return outcome;
      } catch {
        dismiss();
        return 'dismissed';
      } finally { installing = false; emit(); }
    },
  };
}

let offer: ReturnType<typeof createInstallOffer> | undefined;
export function installOffer() {
  if (offer) return offer;
  const nav = navigator as Navigator & { standalone?: boolean };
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
  });
  window.addEventListener('beforeinstallprompt', event => offer!.capture(event as unknown as InstallEvent));
  window.addEventListener('appinstalled', () => offer!.installed());
  for (const query of [display, fullscreen, minimal]) query.addEventListener('change', () => offer!.checkInstalled());
  return offer;
}
