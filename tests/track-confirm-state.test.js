import test from 'node:test';
import assert from 'node:assert/strict';
import { trackConfirmView, trackPackStateLabel } from '../src/track-confirm-state.ts';

test('the main CTA advertises the download or update before any transfer starts', () => {
  for (const [state, key] of [['missing', 'track.confirmDownload'], ['update', 'track.confirmUpdate'], ['error', 'track.confirmRetry'], ['ready', 'track.confirm'], ['unavailable', 'track.confirm']]) {
    assert.deepEqual(trackConfirmView(state), { state, key, disabled: false, busy: false });
  }
});
test('checking and verifying never look like confirmation or a second download', () => {
  assert.deepEqual(trackConfirmView('checking'), { state: 'checking', key: 'track.confirmChecking', disabled: true, busy: true });
  assert.deepEqual(trackConfirmView('downloading', false, 68), { state: 'downloading', key: 'track.confirmProgress', disabled: true, busy: true });
  assert.deepEqual(trackConfirmView('downloading', false, 100), { state: 'verifying', key: 'track.confirmVerifying', disabled: true, busy: true });
  assert.equal(trackConfirmView('ready', false, 100, true).state, 'verifying');
});
test('locked and coming soon cards remain preview-only, without forced asset transfer', () => {
  for (const state of ['missing', 'checking', 'update', 'ready', 'downloading', 'error', 'unavailable']) {
    assert.deepEqual(trackConfirmView(state, true), { state: 'preview', key: 'track.previewConfirm', disabled: false, busy: false });
  }
});
test('batch prevents a second transfer but ready and preview actions remain available', () => {
  assert.equal(trackConfirmView('missing', false, 0, false, true).disabled, true);
  assert.equal(trackConfirmView('ready', false, 100, false, true).disabled, false);
  assert.equal(trackConfirmView('missing', true, 0, false, true).disabled, false);
});

test('every download state has a distinct, accurate accessible label in both locales', () => {
  const cases = [
    ['checking', 'Checking assets', '檢查素材中'],
    ['unavailable', 'Offline download unavailable', '離線下載不可用'],
    ['missing', 'Download assets', '下載素材'],
    ['ready', 'Downloaded', '已下載'],
    ['update', 'Update assets', '更新素材'],
    ['downloading', 'Downloading', '下載中'],
    ['error', 'Retry download', '重新下載'],
  ];
  for (const [state, en, zh] of cases) {
    assert.equal(trackPackStateLabel(state, false), en);
    assert.equal(trackPackStateLabel(state, true), zh);
  }
});
