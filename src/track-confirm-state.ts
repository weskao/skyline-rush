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
