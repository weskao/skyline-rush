import { TRACK_DOWNLOADS } from '#host';

type WorkerState = 'checking' | 'ready' | 'unavailable' | 'error';

/** Control must belong to this game's own worker; an origin-wide SW is not a pack reader. */
export function createTrackPackWorker(baseUrl: string, onChange: (state: WorkerState) => void) {
  const workers = (() => {
    try { return TRACK_DOWNLOADS && globalThis.isSecureContext && globalThis.caches ? navigator.serviceWorker : undefined; }
    catch { return undefined; }
  })();
  const script = new URL('track-asset-sw.js', baseUrl).href;
  const controller = () => workers?.controller?.scriptURL === script ? workers.controller : null;
  let state: WorkerState = controller() ? 'ready' : workers ? 'checking' : 'unavailable';
  let pending: Promise<void> | undefined;

  function show(next: WorkerState): void {
    if (state === next) return;
    state = next;
    onChange(next);
  }
  // Also recover if activation finishes after our UI timeout. Do not require
  // reload or presume that an unrelated worker can read the pack index.
  workers?.addEventListener('controllerchange', () => {
    if (controller()) show('ready');
    else if (state === 'ready') show('error');
  });

  async function initialize(): Promise<void> {
    if (!workers) return;
    show('checking');
    let stop: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        new Promise<void>((resolve, reject) => {
          const check = () => { if (controller()) resolve(); };
          stop = () => workers.removeEventListener('controllerchange', check);
          workers.addEventListener('controllerchange', check);
          void workers.register(script, { scope: baseUrl }).then(check, reject);
          check();
        }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(Error('Track worker setup timed out')), 10_000);
        }),
      ]);
      show(controller() ? 'ready' : 'error');
    } catch (error) {
      if (controller()) show('ready');
      else {
        show('error');
        console.warn('Track asset downloads unavailable:', error);
      }
    } finally {
      clearTimeout(timer);
      stop?.();
    }
  }
  return {
    get state(): WorkerState { return state; },
    controller,
    ensure(): Promise<void> {
      if (!workers || controller()) return Promise.resolve();
      return pending ??= initialize().finally(() => { pending = undefined; });
    },
  };
}
