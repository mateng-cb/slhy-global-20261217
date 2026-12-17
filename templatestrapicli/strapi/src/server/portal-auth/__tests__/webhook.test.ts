import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, test } from 'node:test';
import type { Core } from '@strapi/strapi';
import { TABLE } from '../bindings';
import { registerLogtoWebhookRoute, SIGNATURE_HEADER } from '../webhook';

const SIGNING_KEY = 'test-webhook-secret';
const previousSigningKey = process.env.LOGTO_WEBHOOK_SIGNING_KEY;

function hmacHex(body: Buffer, key: string): string {
  return crypto.createHmac('sha256', key).update(body).digest('hex');
}

type WebhookCtx = {
  status: number;
  body: unknown;
  state: { logtoWebhookRawBody?: Buffer };
  request: {
    body?: unknown;
    rawBody?: Buffer | string;
    headers: Record<string, string | string[] | undefined>;
  };
  get: (name: string) => string | undefined;
};

type Handler = (ctx: WebhookCtx) => Promise<void>;

function createCtx(opts: {
  rawBody?: Buffer;
  body?: unknown;
  signature?: string;
}): WebhookCtx {
  const signature = opts.signature;
  return {
    status: 0,
    body: undefined,
    state: opts.rawBody ? { logtoWebhookRawBody: opts.rawBody } : {},
    request: {
      body: opts.body,
      headers: signature ? { [SIGNATURE_HEADER]: signature } : {},
    },
    get: (name: string) => (name === SIGNATURE_HEADER ? signature : undefined),
  };
}

function registerHandler(opts: { throwOnBindingLookup?: boolean } = {}): Handler {
  let handler: Handler | undefined;
  const strapi = {
    log: { info() {}, warn() {}, error() {} },
    server: {
      routes: (routes: Array<{ handler: Handler }>) => {
        handler = routes[0]?.handler;
      },
    },
    db: {
      connection: Object.assign(
        (table: string) => {
          assert.equal(table, TABLE);
          return {
            where: () => ({
              first: async () => {
                if (opts.throwOnBindingLookup) {
                  throw new Error('binding lookup failed');
                }
                return undefined;
              },
            }),
          };
        },
        { fn: { now: () => 'NOW' } },
      ),
    },
  } as unknown as Core.Strapi;

  registerLogtoWebhookRoute(strapi);
  assert.ok(handler, 'expected webhook handler to be registered');
  return handler;
}

after(() => {
  if (previousSigningKey === undefined) {
    delete process.env.LOGTO_WEBHOOK_SIGNING_KEY;
  } else {
    process.env.LOGTO_WEBHOOK_SIGNING_KEY = previousSigningKey;
  }
});

test('webhook rejects missing captured raw body instead of HMAC on JSON.stringify', async () => {
  process.env.LOGTO_WEBHOOK_SIGNING_KEY = SIGNING_KEY;
  const handler = registerHandler();
  const body = { event: 'User.Deleted', data: { id: 'u1' } };
  const serialized = Buffer.from(JSON.stringify(body), 'utf8');
  const ctx = createCtx({
    body,
    signature: hmacHex(serialized, SIGNING_KEY),
  });

  await handler(ctx);

  assert.equal(ctx.status, 500);
  assert.deepEqual(ctx.body, { error: 'raw_body_missing' });
});

test('webhook returns 500 when handler throws after a valid signature', async () => {
  process.env.LOGTO_WEBHOOK_SIGNING_KEY = SIGNING_KEY;
  const handler = registerHandler({ throwOnBindingLookup: true });
  const rawBody = Buffer.from(
    JSON.stringify({ event: 'User.Deleted', data: { id: 'u1' } }),
    'utf8',
  );
  const ctx = createCtx({
    rawBody,
    body: JSON.parse(rawBody.toString('utf8')),
    signature: hmacHex(rawBody, SIGNING_KEY),
  });

  await handler(ctx);

  assert.equal(ctx.status, 500);
  assert.deepEqual(ctx.body, { error: 'handler_error' });
});

test('webhook returns 200 when directory-sync skips missing user id', async () => {
  process.env.LOGTO_WEBHOOK_SIGNING_KEY = SIGNING_KEY;
  const handler = registerHandler({ throwOnBindingLookup: true });
  const rawBody = Buffer.from(JSON.stringify({ event: 'User.Deleted' }), 'utf8');
  const ctx = createCtx({
    rawBody,
    body: { event: 'User.Deleted' },
    signature: hmacHex(rawBody, SIGNING_KEY),
  });

  await handler(ctx);

  assert.equal(ctx.status, 200);
  assert.deepEqual(ctx.body, { ok: true });
});
