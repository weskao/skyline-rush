import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerConfirm, confirmDialog, confirmView } from '../src/confirm-dialog.ts';

test('destructive confirmation styling never leaks to ordinary confirmations', async () => {
  const options = { title: 'Review action', body: '', confirm: 'Continue', cancel: 'Cancel' };
  const destructive = confirmDialog({ ...options, tone: 'danger' });
  assert.equal(confirmView.tone, 'danger');
  answerConfirm(false);
  assert.equal(await destructive, false);
  const ordinary = confirmDialog(options);
  assert.equal(confirmView.tone, 'review');
  answerConfirm(true);
  assert.equal(await ordinary, true);
});
