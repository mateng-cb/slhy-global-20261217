import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizePhone } from '../phone';

test('normalizePhone strips non-digits', () => {
  assert.equal(normalizePhone('+86 138-0013-8000'), '13800138000');
});

test('normalizePhone drops leading 86 for CN mobile', () => {
  assert.equal(normalizePhone('8613800138000'), '13800138000');
});

test('normalizePhone returns null for empty', () => {
  assert.equal(normalizePhone(''), null);
  assert.equal(normalizePhone(null), null);
});
