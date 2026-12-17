import assert from 'node:assert/strict';
import test from 'node:test';
import { parseWebhookPayload } from '../directory-sync';

test('parseWebhookPayload reads id and suspension', () => {
  const a = parseWebhookPayload({
    event: 'User.SuspensionStatus.Updated',
    data: { id: 'u1', isSuspended: true },
  });
  assert.equal(a.event, 'User.SuspensionStatus.Updated');
  assert.equal(a.logtoUserId, 'u1');
  assert.equal(a.isSuspended, true);
});

test('parseWebhookPayload falls back to params.userId', () => {
  const a = parseWebhookPayload({
    event: 'User.Deleted',
    params: { userId: 'u2' },
    data: {},
  });
  assert.equal(a.logtoUserId, 'u2');
  assert.equal(a.isSuspended, false);
});
