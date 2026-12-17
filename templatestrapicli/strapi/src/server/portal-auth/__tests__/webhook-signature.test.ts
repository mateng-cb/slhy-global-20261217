import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { verifyLogtoWebhookSignature } from '../webhook-signature';

test('accepts valid HMAC hex', () => {
  const key = 'test-secret';
  const body = Buffer.from('{"event":"User.Deleted"}', 'utf8');
  const sig = crypto.createHmac('sha256', key).update(body).digest('hex');
  assert.equal(verifyLogtoWebhookSignature(body, key, sig), true);
});

test('rejects bad signature', () => {
  assert.equal(verifyLogtoWebhookSignature('{}', 'key', '00'), false);
});

test('rejects missing header', () => {
  assert.equal(verifyLogtoWebhookSignature('{}', 'key', undefined), false);
});

test('rejects empty signing key', () => {
  const body = '{}';
  const sig = crypto.createHmac('sha256', 'key').update(body).digest('hex');
  assert.equal(verifyLogtoWebhookSignature(body, '', sig), false);
});

test('accepts uppercase hex signature', () => {
  const key = 'test-secret';
  const body = '{"event":"User.Deleted"}';
  const sig = crypto.createHmac('sha256', key).update(body).digest('hex').toUpperCase();
  assert.equal(verifyLogtoWebhookSignature(body, key, sig), true);
});
