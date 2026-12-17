import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import type { IncomingMessage } from 'node:http';
import test from 'node:test';
import type { Core } from '@strapi/strapi';
import rawBodyMiddleware from '../../../middlewares/logto-webhook-raw-body';
import { WEBHOOK_PATH } from '../webhook';

const MAX_WEBHOOK_BODY_BYTES = 1024 * 1024;

test('raw-body middleware responds 413 and skips next when body exceeds 1MB', async () => {
  const mw = rawBodyMiddleware({}, { strapi: {} as Core.Strapi });
  const payload = Buffer.alloc(MAX_WEBHOOK_BODY_BYTES + 1, 0x61);
  const req = Readable.from([payload]) as IncomingMessage & { complete?: boolean };
  req.headers = {};
  req.method = 'POST';
  req.url = WEBHOOK_PATH;
  req.httpVersion = '1.1';
  req.socket = {} as IncomingMessage['socket'];

  const ctx = {
    method: 'POST',
    path: WEBHOOK_PATH,
    req,
    request: { body: undefined as unknown, req },
    state: {} as Record<string, unknown>,
    status: 0,
    body: undefined as unknown,
  };

  let nextCalled = false;
  await mw(ctx, async () => {
    nextCalled = true;
  });

  assert.equal(ctx.status, 413);
  assert.deepEqual(ctx.body, { error: 'payload_too_large' });
  assert.equal(nextCalled, false);
  assert.equal(ctx.state.logtoWebhookRawBody, undefined);
});
