import type { Object3D } from 'three';
import type { ModelCache, ModelHandle } from './asset-model-loader.ts';
import type { TrackLook } from './track-look.ts';

export function createLateModelLoader(cache: Pick<ModelCache, 'load'>, signal: AbortSignal, dataset: Record<string, string | undefined>) {
  /** One GLB a track's look entry names under `slot`: fetched once on Medium+, in the scene only from outside a race on. */
  return function lateModel(id: string, slot: 'scenery' | 'boats' | 'landmarks' | 'homes' | 'shops' | 'infra' | 'props' | 'roadside', status: string, attach: (source: Object3D) => void, detach: () => void) {
    let requested = false, failed = false, handle: ModelHandle | null = null;
    const fallback = (reason: string): void => { failed = true; dataset[status] = `fallback:${reason}`; };
    const part = {
      attached: false,
      wanted: (look: TrackLook | undefined): boolean => look?.[slot] === id,
      pending: (look: TrackLook | undefined): boolean => part.wanted(look) && !part.attached && !failed,
      /** True when the model just joined the scene: its programs need the warmup. */
      update(look: TrackLook | undefined, racing: boolean): boolean {
        if (!part.wanted(look)) return false;
        if (!requested) {
          requested = true;
          dataset[status] = 'loading';
          cache.load(id, { signal: signal }).then(result => {
            if (signal.aborted) {
              if (result.kind === 'model') result.release();
              return;
            }
            if (result.kind === 'model') { handle = result; return; }
            fallback(result.reason);
            console.warn(`[coast-assets] ${id} → ${result.fallback} (${result.reason})`);
          }, () => { if (!signal.aborted) fallback('load'); });
        }
        if (!handle || part.attached) return false;
        if (racing) { dataset[status] = 'waiting-for-race-end'; return false; }
        try { attach(handle.instance()); }
        catch (error) {
          detach(); handle.release(); handle = null;
          fallback('attach');
          console.warn(`[coast-assets] ${id} → procedural (${error})`);
          return false;
        }
        part.attached = true;
        dataset[status] = 'attached';
        return true;
      },
      /** Leaves the scene before the cache frees the GLB resources. */
      dispose(): void {
        if (part.attached) detach();
        handle?.release();
        handle = null;
        dataset[status] = 'off';
      },
    };
    return part;
  };
}
