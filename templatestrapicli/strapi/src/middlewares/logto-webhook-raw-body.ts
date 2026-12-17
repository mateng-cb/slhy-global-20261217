import { Readable } from 'node:stream';
import type { Core } from '@strapi/strapi';
import type { IncomingMessage } from 'node:http';
import { WEBHOOK_PATH } from '../server/portal-auth/webhook';

const MAX_WEBHOOK_BODY_BYTES = 1024 * 1024;

/**
 * Capture raw body for Logto webhook HMAC before strapi::body consumes the stream,
 * then restore a readable stream so koa-body does not throw "stream is not readable".
 */
export default (_config: unknown, _options: { strapi: Core.Strapi }) => {
  return async (
    ctx: {
      method: string;
      path: string;
      req: IncomingMessage;
      request?: { body?: unknown; req?: IncomingMessage };
      state: Record<string, unknown>;
      status?: number;
      body?: unknown;
    },
    next: () => Promise<void>,
  ) => {
    if (ctx.method === 'POST' && ctx.path === WEBHOOK_PATH) {
      const chunks: Buffer[] = [];
      let total = 0;
      let exceeded = false;

      await new Promise<void>((resolve, reject) => {
        const onData = (chunk: Buffer | string) => {
          if (exceeded) return;
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          total += buf.length;
          if (total > MAX_WEBHOOK_BODY_BYTES) {
            exceeded = true;
            chunks.length = 0;
            ctx.req.destroy();
            resolve();
            return;
          }
          chunks.push(buf);
        };
        ctx.req.on('data', onData);
        ctx.req.on('end', () => resolve());
        ctx.req.on('error', (err) => {
          if (exceeded) {
            resolve();
            return;
          }
          reject(err);
        });
      });

      if (exceeded) {
        ctx.status = 413;
        ctx.body = { error: 'payload_too_large' };
        return;
      }

      const raw = Buffer.concat(chunks);
      ctx.state.logtoWebhookRawBody = raw;
      try {
        ctx.request!.body = JSON.parse(raw.length ? raw.toString('utf8') : '{}');
      } catch {
        ctx.request!.body = {};
      }

      const original = ctx.req;
      const restored = Readable.from(raw) as IncomingMessage & { complete?: boolean };
      restored.headers = original.headers;
      restored.method = original.method;
      restored.url = original.url;
      restored.httpVersion = original.httpVersion;
      restored.socket = original.socket;
      restored.complete = true;
      ctx.req = restored;
      if (ctx.request) {
        ctx.request.req = restored;
      }
    }
    await next();
  };
};
