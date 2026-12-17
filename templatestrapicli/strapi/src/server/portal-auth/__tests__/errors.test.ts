import assert from 'node:assert/strict';
import test from 'node:test';
import { PortalSsoError, messageForErrorCode, ERROR_MESSAGES } from '../errors';

test('messageForErrorCode returns message for phone_missing', () => {
  assert.equal(messageForErrorCode('phone_missing'), ERROR_MESSAGES.phone_missing);
});

test('messageForErrorCode returns oauth2_failed for unknown code', () => {
  assert.equal(messageForErrorCode('unknown_code'), ERROR_MESSAGES.oauth2_failed);
});

test('PortalSsoError sets code for account_disabled', () => {
  assert.equal(new PortalSsoError('account_disabled').code, 'account_disabled');
});
