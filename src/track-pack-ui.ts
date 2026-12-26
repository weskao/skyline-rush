import { getLocale, onLocaleChange, t, formatNumber } from './i18n.ts';
import { setAttributeIfChanged, setHiddenIfChanged, setTextIfChanged } from './hud-dom.ts';
import { trackConfirmView, trackPackStateLabel } from './track-confirm-state.ts';
import { ensureStartupTrackPack, type StartupTrackReport } from './startup-track-pack.ts';
import { trackAssetPack } from './track-asset-packs.ts';
import { createTrackPackStore, type PackProgress, type PackStatus, type TrackAssetPack } from './track-pack-store.ts';
import { createTrackPackWorker } from './track-pack-worker.ts';
import { createTrackPreviewWork } from './track-preview-work.ts';
import { downloadTrackPackBatch, MAX_CONCURRENT_TRACK_DOWNLOADS, type BatchProgress } from './track-pack-batch.ts';

type Graphics = { quality: 'low' | 'medium' | 'high'; ultra: boolean };
type UiStatus = PackStatus | 'checking' | 'downloading' | 'error';
const RING = 100;
declare const __TRACK_PACK_FILE_BYTES__: Readonly<Record<string, number>>;

export function setupTrackPackUI(getGraphics: () => Graphics) {
  const cards = [...document.querySelectorAll<HTMLButtonElement>('#lobby-track-options [data-track], #lobby-track-options [data-upcoming-track]')];
  const allButton = document.querySelector<HTMLButtonElement>('#track-choose-download-all')!;
  const summary = document.querySelector<HTMLElement>('#track-choose-pack-summary')!;
  const chooser = summary.closest('dialog')!;
  const version = document.querySelector<HTMLElement>('#track-choose-pack-version')!;
  const confirm = document.querySelector<HTMLButtonElement>('#track-choose-confirm')!;
  const actionLabel = confirm.querySelector<HTMLElement>('span')!;
  let selectedSize: { signature: string; bytes: number; unknown: number } | null = null;
  const sizeWork = createTrackPreviewWork();
  const cancelSelectedSize = sizeWork.cancel;
  const store = createTrackPackStore();
  const cached = new Map<string, { signature: string; status: UiStatus }>();
  const busy = new Map<string, { signature: string; progress: PackProgress }>();
  const singleDownloads = new Map<string, Promise<boolean>>();
  let selectedId: string | null = null, generation = 0;
  let batch: AbortController | null = null, batchProgress: BatchProgress | null = null;
  const baseUrl = new URL(import.meta.env.BASE_URL, location.href).href;
  const worker = createTrackPackWorker(baseUrl, state => {
    if (state === 'ready') void refresh();
    else { generation++; paintAll(); }
  });
  const chinese = (): boolean => getLocale() === 'zh-TW';
  const idOf = (card: HTMLButtonElement): string => card.dataset.track ?? card.dataset.upcomingTrack ?? '';
  const packsById = new Map<string, TrackAssetPack>();
  let packTier = '';
  const packFor = (id: string | null): TrackAssetPack | null => {
    if (!id) return null;
    const { quality, ultra } = getGraphics();
    const tier = quality === 'high' && ultra ? 'ultra' : quality;
    if (tier !== packTier) { packsById.clear(); packTier = tier; }
    const cachedPack = packsById.get(id);
    if (cachedPack) return cachedPack;
    const pack = trackAssetPack(id, quality, ultra);
    if (pack) packsById.set(id, pack);
    return pack;
  };
  const labelOf = (card: HTMLButtonElement): string => card.querySelector('strong')?.textContent ?? idOf(card);
  const stateFor = (pack: TrackAssetPack): UiStatus => {
    if (worker.state !== 'ready') return worker.state === 'checking' ? 'checking' : 'unavailable';
    if (busy.get(pack.trackId)?.signature === pack.signature) return 'downloading';
    const saved = cached.get(pack.trackId);
    return saved?.signature === pack.signature ? saved.status : 'checking';
  };
  function ring(node: HTMLElement, percent: number): void {
    const circle = node.querySelector<SVGCircleElement>('.track-pack-ring-fill');
    const offset = String(RING * (1 - Math.max(0, Math.min(1, percent))));
    if (circle && circle.style.strokeDashoffset !== offset) circle.style.strokeDashoffset = offset;
  }
  function paintCard(card: HTMLButtonElement): void {
    const id = idOf(card), pack = packFor(id);
    const control = card.parentElement?.querySelector<HTMLButtonElement>('.track-pack-action');
    if (!control || !pack) return;
    const state = stateFor(pack), progress = busy.get(id)?.progress;
    const fraction = state === 'ready' ? 1 : state === 'downloading' ? (progress?.done ?? 0) / Math.max(1, progress?.total ?? 1) : 0;
    if (card.dataset.packState !== state) card.dataset.packState = state;
    if (control.dataset.packState !== state) control.dataset.packState = state;
    const percent = String(Math.round(100 * fraction));
    if (control.dataset.packProgress !== percent) control.dataset.packProgress = percent;
    // Only a verified-current pack hides its icon. While checking, or online-only, a dimmed standby icon stays so the row never reads as empty.
    const hidden = state === 'ready';
    setHiddenIfChanged(control, hidden);
    const standby = state === 'checking' || state === 'unavailable';
    const disabled = !!batch || hidden || standby || state === 'downloading';
    if (control.disabled !== disabled) control.disabled = disabled;
    ring(control, fraction);
    const stateLabel = trackPackStateLabel(state, chinese());
    const detail = state === 'downloading' ? ' ' + Math.round(fraction * 100) + '%' : '';
    setAttributeIfChanged(control, 'aria-label', labelOf(card) + ' · ' + stateLabel + detail + ' · v' + pack.version);
    const title = stateLabel + detail + ' · v' + pack.version;
    if (control.title !== title) control.title = title;
    setAttributeIfChanged(card, 'aria-description', stateLabel + ' · v' + pack.version);
  }
  function paintSelection(): void {
    const selected = packFor(selectedId);
    const status = selected ? stateFor(selected) : 'unavailable';
    const progress = selectedId ? busy.get(selectedId)?.progress : undefined;
    const percent = Math.round(100 * (progress?.done ?? 0) / Math.max(1, progress?.total ?? 1));
    const view = trackConfirmView(status, confirm.dataset.previewOnly === 'true', percent, confirm.dataset.confirmPending === 'true', !!batch);
    if (confirm.dataset.confirmState !== view.state) confirm.dataset.confirmState = view.state;
    const disabled = !selectedId || view.disabled;
    if (confirm.disabled !== disabled) confirm.disabled = disabled;
    if (view.busy) setAttributeIfChanged(confirm, 'aria-busy', 'true');
    else if (confirm.hasAttribute('aria-busy')) confirm.removeAttribute('aria-busy');
    if (actionLabel.hasAttribute('data-i18n')) actionLabel.removeAttribute('data-i18n');
    setTextIfChanged(actionLabel, t(view.key, { percent }));
    if (chooser.hasAttribute('data-selection-downloading')) setTextIfChanged(summary, t('track.selectTransferWait'));
    const size = selected && selectedSize?.signature === selected.signature ? selectedSize : null;
    const showSize = selected && ['missing', 'update', 'error'].includes(status) && view.state !== 'preview';
    const amount = size && formatNumber(size.bytes / 1000000, { style: 'unit', unit: 'megabyte', unitDisplay: 'short', minimumFractionDigits: 1, maximumFractionDigits: 2 });
    const detail = !showSize ? '' : !size || size.unknown && !size.bytes ? t('track.sizeUnknown')
      : size.unknown ? t('track.sizeAtLeast', { amount }) : t('track.sizeApprox', { amount });
    setTextIfChanged(version, selected ? ['v' + selected.version, t('vfx.quality.' + selected.tier).toUpperCase(), detail].filter(Boolean).join(' · ') : '');
  }
  function refreshSelectedSize(): void {
    const selected = packFor(selectedId);
    selectedSize = null;
    if (!selected || worker.state !== 'ready' || !['missing', 'update', 'error'].includes(stateFor(selected))) return cancelSelectedSize();
    sizeWork.schedule(async signal => {
      try {
        const staticBytes = typeof __TRACK_PACK_FILE_BYTES__ === 'undefined' ? {} : __TRACK_PACK_FILE_BYTES__;
        const size = await store.remainingSize(selected, staticBytes, signal);
        if (!signal.aborted && packFor(selectedId)?.signature === selected.signature) {
          selectedSize = { signature: selected.signature, ...size };
          paintSelection();
        }
      } catch { /* Superseded, missing storage, and unknown size never delay the action. */ }
    });
  }
  function paintSummary(): void {
    if (chooser.hasAttribute('data-selection-downloading')) return;
    const packs = cards.map(card => packFor(idOf(card))).filter((pack): pack is TrackAssetPack => !!pack);
    const ready = packs.filter(pack => stateFor(pack) === 'ready').length;
    const fraction = batchProgress && batchProgress.total
      ? (batchProgress.completed + batchProgress.activeFraction) / batchProgress.total
      : packs.length ? ready / packs.length : 0;
    const active = !!batch;
    const label = active ? chinese() ? '取消下載' : 'Cancel downloads'
      : ready === packs.length ? chinese() ? '全部已下載' : 'All downloaded'
      : chinese() ? '下載全部' : 'Download all';
    if (worker.state !== 'ready' || packs.length > 0 && packs.every(pack => stateFor(pack) === 'unavailable')) {
      const retry = worker.state === 'error';
      const waiting = worker.state === 'checking';
      const label = t(retry ? 'track.setupRetry' : waiting ? 'track.setupChecking' : 'track.setupUnavailable');
      allButton.hidden = !retry;
      allButton.disabled = !retry;
      allButton.dataset.packState = retry ? 'error' : 'checking';
      allButton.querySelector<HTMLElement>('.track-download-label')!.textContent = label;
      setAttributeIfChanged(allButton, 'aria-label', label);
      summary.textContent = t(retry ? 'track.setupFailed' : waiting ? 'track.setupChecking' : 'track.setupUnavailable');
      return;
    }
    allButton.hidden = !packs.length || (!active && ready === packs.length);
    allButton.disabled = !active && (ready === packs.length || singleDownloads.size > 0 || busy.size > 0);
    allButton.dataset.packState = !active && ready === packs.length ? 'ready' : active ? 'downloading' : 'missing';
    allButton.querySelector<HTMLElement>('.track-download-label')!.textContent = label;
    allButton.setAttribute('aria-label', label + ' · ' + ready + '/' + packs.length);
    ring(allButton, fraction);
    summary.textContent = active && batchProgress
      ? (chinese() ? '下載進度 ' : 'Downloaded ') + batchProgress.completed + '/' + batchProgress.total +
        (batchProgress.failed ? ' · ' + batchProgress.failed + (chinese() ? ' 張失敗' : ' failed') : '')
      : ready + '/' + packs.length + (chinese() ? ' 張已下載' : ' downloaded');
  }
  function paintAll(): void {
    for (const card of cards) paintCard(card);
    paintSelection();
    paintSummary();
  }
  async function refresh(): Promise<void> {
    const current = ++generation;
    if (worker.state !== 'ready') { paintAll(); return; }
    const result = await Promise.all(cards.map(async card => {
      const pack = packFor(idOf(card));
      if (!pack) return null;
      const previous = cached.get(pack.trackId);
      const status = await store.status(pack);
      return { pack, previous, status: status === 'missing' && await store.updateRequired(pack) ? 'update' as const : status };
    }));
    if (current !== generation) return;
    for (const entry of result) if (entry && !busy.has(entry.pack.trackId)) {
      const prior = cached.get(entry.pack.trackId);
      if (prior !== entry.previous) continue; // An installation settled after this read began.
      if (prior?.signature === entry.pack.signature && prior.status === 'error' && entry.status !== 'ready') continue;
      cached.set(entry.pack.trackId, { signature: entry.pack.signature, status: entry.status });
    }
    paintAll();
    refreshSelectedSize();
  }
  async function prepareStartupTrack(id: string, report: StartupTrackReport): Promise<'ready' | 'unavailable'> {
    report('checking', 0);
    await worker.ensure();
    const pack = packFor(id);
    if (!pack || worker.state === 'unavailable') return 'unavailable';
    if (!worker.controller()) throw Error('Track asset worker is not controlling this page');
    let installed = false; // install() verifies the pack after publishing its index.
    const result = await ensureStartupTrackPack({
      status: () => installed ? Promise.resolve('ready') : store.status(pack),
      updateRequired: () => store.updateRequired(pack),
      install: async progress => { await install(pack, progress); installed = true; },
    }, report);
    if (result === 'ready' && !installed) await publishCached(pack);
    cached.set(id, { signature: pack.signature, status: result });
    paintAll();
    return result;
  }

  async function publishCached(pack: TrackAssetPack): Promise<void> {
    const controller = worker.controller();
    if (!controller) return;
    await new Promise<void>((resolve, reject) => {
      const channel = new MessageChannel();
      let complete = false;
      const cleanup = () => {
        if (complete) return false;
        complete = true;
        clearTimeout(timeout);
        channel.port1.onmessage = null;
        channel.port1.close();
        return true;
      };
      const done = () => { if (cleanup()) resolve(); };
      const timeout = setTimeout(done, 1000);
      channel.port1.onmessage = done;
      try {
        controller.postMessage({ type: 'track-pack-index-updated',
          urls: pack.assets.map(asset => new URL(asset.url, baseUrl).href) }, [channel.port2]);
      } catch (error) {
        cleanup();
        channel.port2.close(); // Transfer did not complete; this port is still ours.
        reject(error);
      }
    });
  }
  async function install(pack: TrackAssetPack, onProgress?: (progress: PackProgress) => void, signal?: AbortSignal): Promise<PackProgress> {
    const progress: PackProgress = { done: 0, total: pack.assets.length, downloaded: 0, reused: 0 };
    busy.set(pack.trackId, { signature: pack.signature, progress });
    paintAll();
    try {
      const result = await store.download(pack, next => {
        const current = busy.get(pack.trackId);
        if (current?.signature !== pack.signature) return;
        current.progress = next;
        onProgress?.(next);
        const card = cards.find(card => idOf(card) === pack.trackId);
        if (card) paintCard(card);
        if (selectedId === pack.trackId) paintSelection();
        if (!batch) paintSummary();
      }, signal, batch ? 1 : 2);
      await publishCached(pack);
      const status = await store.status(pack);
      if (status !== 'ready') throw Error('Track pack incomplete: ' + pack.trackId);
      cached.set(pack.trackId, { signature: pack.signature, status });
      return result;
    } catch (error) {
      if (!signal?.aborted) cached.set(pack.trackId, { signature: pack.signature, status: 'error' });
      throw error;
    } finally {
      busy.delete(pack.trackId);
      paintAll();
      if (selectedId === pack.trackId) refreshSelectedSize();
    }
  }
  function downloadSelected(id: string): Promise<boolean> | null {
    const pack = packFor(id);
    if (worker.state !== 'ready' || !pack || stateFor(pack) === 'ready' || stateFor(pack) === 'unavailable') return null;
    if (stateFor(pack) === 'checking') return Promise.resolve(false);
    const existing = singleDownloads.get(id);
    if (existing) return existing;
    if (batch || busy.has(id)) return Promise.resolve(false);
    const task = install(pack).then(() => stateFor(pack) === 'ready', error => {
      console.warn('Track asset download failed:', error);
      return false;
    }).finally(() => { singleDownloads.delete(id); paintAll(); });
    singleDownloads.set(id, task);
    paintSummary();
    return task;
  }
  for (const card of cards) {
    const action = card.parentElement?.querySelector<HTMLButtonElement>('.track-pack-action');
    action?.addEventListener('click', () => { void downloadSelected(idOf(card)); });
  }
  allButton.addEventListener('click', async () => {
    if (batch) { batch.abort(); return; }
    if (worker.state === 'error') {
      await worker.ensure();
      return; // Retry setup never starts all 16 downloads implicitly.
    }
    if (worker.state !== 'ready' || busy.size || singleDownloads.size) return;
    await refresh();
    if (batch || busy.size || singleDownloads.size) return;
    const packs = cards.map(card => packFor(idOf(card))).filter((pack): pack is TrackAssetPack => !!pack);
    if (!packs.some(pack => stateFor(pack) !== 'ready')) return;
    const current = batch = new AbortController();
    batchProgress = { completed: 0, total: packs.length, activeId: null, fileDone: 0, fileTotal: 0, failed: 0, activeFraction: 0 };
    paintAll();
    try {
      await downloadTrackPackBatch(packs, {
        status: pack => store.status(pack),
        download: (pack, progress, signal) => install(pack, progress, signal),
      }, progress => { batchProgress = progress; paintSummary(); },
      (pack, ok) => {
        cached.set(pack.trackId, { signature: pack.signature, status: ok ? 'ready' : 'error' });
        paintAll();
      }, current.signal, MAX_CONCURRENT_TRACK_DOWNLOADS);
    } catch (error) {
      if (!current.signal.aborted) console.warn('Track batch download failed:', error);
    } finally {
      if (batch === current) { batch = null; batchProgress = null; }
      void refresh();
    }
  });
  /** A native modal prevents START/restart when a previously installed track has a newer asset release. */
  let pendingGate: Promise<boolean> | null = null;
  function requireUpdated(id: string, canPrompt = () => true): Promise<boolean> {
    if (pendingGate) return pendingGate;
    const pack = packFor(id);
    if (!pack) return Promise.resolve(true);
    return store.updateRequired(pack).then(required => {
      if (!required || !canPrompt()) return !required;
      if (pendingGate) return pendingGate;
      pendingGate = new Promise<boolean>(resolve => {
        let dialog = document.querySelector<HTMLDialogElement>('#track-required-update');
        if (!dialog) {
          dialog = document.createElement('dialog');
          dialog.id = 'track-required-update';
          dialog.setAttribute('data-scroll-cue', '');
          dialog.setAttribute('aria-labelledby', 'track-update-title');
          dialog.setAttribute('aria-describedby', 'track-update-message');
          dialog.innerHTML = '<header><img class="track-update-warning" width="32" height="32" alt="" decoding="async">' +
            '<h2 id="track-update-title"></h2></header><p id="track-update-message"></p>' +
            '<p id="track-update-progress" role="status" aria-live="polite"></p>' +
            '<div class="track-update-actions"><button id="track-update-cancel" type="button"></button>' +
            '<button id="track-update-now" type="button"></button></div>';
          const warning = dialog.querySelector('img')!;
          warning.src = `${import.meta.env.BASE_URL}feature-assets/motorsport-icons/warning@3x.webp`;
          warning.addEventListener('error', () => { warning.hidden = true; }, { once: true });
          document.body.append(dialog);
        }
        dialog.dataset.updateState = 'ready';
        const title = dialog.querySelector<HTMLElement>('#track-update-title')!;
        const info = dialog.querySelector<HTMLElement>('#track-update-message')!;
        const progress = dialog.querySelector<HTMLElement>('#track-update-progress')!;
        const cancel = dialog.querySelector<HTMLButtonElement>('#track-update-cancel')!;
        const update = dialog.querySelector<HTMLButtonElement>('#track-update-now')!;
        const name = cards.find(card => idOf(card) === id);
        title.textContent = chinese() ? '必須更新賽道' : 'Track update required';
        info.textContent = (name ? labelOf(name) + ' · ' : '') + 'v' + pack.version + ' · ' +
          (chinese() ? '請先完成新版本素材更新，才能進入賽道。' : 'Update this map before racing.');
        progress.textContent = chinese() ? '準備更新…' : 'Ready to update';
        cancel.textContent = chinese() ? '稍後再說' : 'Not now';
        update.textContent = chinese() ? '立即更新' : 'Update now';
        const controller = new AbortController();
        let done = false;
        const finish = (allowed: boolean): void => {
          if (done) return;
          done = true;
          controller.abort();
          // Native close is cancellation, and a closed gate must not retain the old pack or handlers.
          const accepted = allowed && dialog.open;
          cancel.onclick = update.onclick = dialog.oncancel = dialog.onclose = null;
          if (dialog.open) dialog.close();
          resolve(accepted);
        };
        cancel.onclick = () => finish(false);
        dialog.oncancel = event => { event.preventDefault(); finish(false); };
        dialog.onclose = () => { if (!dialog.open) finish(false); };
        update.onclick = async () => {
          dialog.dataset.updateState = 'downloading';
          progress.textContent = t('track.updateStarting');
          update.disabled = true;
          try {
            await install(pack, state => {
              if (done || !dialog.open) return;
              progress.textContent = (chinese() ? '正在更新 ' : 'Updating ') +
                state.done + '/' + state.total + ' (' + Math.round(100 * state.done / Math.max(1, state.total)) + '%)';
            }, controller.signal);
            if (done || !dialog.open) { finish(false); return; }
            if (await store.status(pack) !== 'ready' || await store.updateRequired(pack)) throw Error('Updated pack did not validate');
            finish(true);
          } catch (error) {
            if (controller.signal.aborted) return;
            dialog.dataset.updateState = 'error';
            progress.textContent = t('track.updateFailed');
            update.textContent = t('track.confirmRetry');
            console.warn('Track version update failed:', error);
            update.disabled = false;
            if (document.activeElement === document.body || document.activeElement === dialog) update.focus();
          }
        };
        update.disabled = false;
        dialog.showModal();
        update.focus();
      }).finally(() => { pendingGate = null; });
      return pendingGate;
    });
  }
  onLocaleChange(() => paintAll());
  if (worker.state === 'ready') void refresh();
  else { paintAll(); void worker.ensure(); }
  return {
    stage(id: string | null): void { if (selectedId === id) return; const opening = selectedId === null; selectedId = id; selectedSize = null; cancelSelectedSize(); paintSelection(); if (id) { if (opening) void refresh(); else refreshSelectedSize(); } },
    paintSelection() { paintSelection(); paintSummary(); },
    refresh, requireUpdated, downloadSelected, prepareStartupTrack,
  };
}
