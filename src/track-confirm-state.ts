export type TrackConfirmStatus = 'checking' | 'missing' | 'update' | 'downloading' | 'ready' | 'error' | 'unavailable';

export function trackConfirmView(status: TrackConfirmStatus, previewOnly = false, percent = 0, pending = false, batch = false) {
  if (previewOnly) return { state: 'preview', key: 'track.previewConfirm', disabled: false, busy: false };
  if (status === 'downloading' && percent >= 100 || status === 'ready' && pending)
    return { state: 'verifying', key: 'track.confirmVerifying', disabled: true, busy: true };
  if (status === 'checking') return { state: status, key: 'track.confirmChecking', disabled: true, busy: true };
  if (status === 'downloading') return { state: status, key: 'track.confirmProgress', disabled: true, busy: true };
  const key = status === 'missing' ? 'track.confirmDownload' : status === 'update' ? 'track.confirmUpdate'
    : status === 'error' ? 'track.confirmRetry' : 'track.confirm';
  const needsTransfer = status === 'missing' || status === 'update' || status === 'error';
  return { state: status, key, disabled: pending || batch && needsTransfer, busy: pending };
}

export function trackPackStateLabel(state: TrackConfirmStatus, chinese: boolean): string {
  return state === 'checking' ? chinese ? '檢查素材中' : 'Checking assets'
    : state === 'unavailable' ? chinese ? '離線下載不可用' : 'Offline download unavailable'
    : state === 'ready' ? chinese ? '已下載' : 'Downloaded'
    : state === 'update' ? chinese ? '更新素材' : 'Update assets'
    : state === 'downloading' ? chinese ? '下載中' : 'Downloading'
    : state === 'error' ? chinese ? '重新下載' : 'Retry download'
    : chinese ? '下載素材' : 'Download assets';
}
