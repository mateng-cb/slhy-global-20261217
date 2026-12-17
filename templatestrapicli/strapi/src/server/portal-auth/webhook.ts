import type { Core } from '@strapi/strapi';
import { verifyLogtoWebhookSignature } from './webhook-signature';
import { handleDirectorySyncEvent } from './directory-sync';

export const WEBHOOK_PATH = '/logto/webhook/user-suspension';
export const SIGNATURE_HEADER = 'logto-signature-sha-256';

function getSigningKey(): string {
  return (process.env.LOGTO_WEBHOOK_SIGNING_KEY || '').trim();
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

export function registerLogtoWebhookRoute(strapi: Core.Strapi): void {
  strapi.server.routes([
    {
      method: 'POST',
      path: WEBHOOK_PATH,
      handler: async (ctx: WebhookCtx) => {
        const signingKey = getSigningKey();
        if (!signingKey) {
          strapi.log.error('[portal-app-auth] LOGTO_WEBHOOK_SIGNING_KEY missing');
          ctx.status = 503;
          ctx.body = { error: 'webhook_not_configured' };
          return;
        }

        const raw = ctx.state.logtoWebhookRawBody;
        if (!Buffer.isBuffer(raw)) {
          strapi.log.error('[portal-app-auth] webhook raw body missing');
          ctx.status = 500;
          ctx.body = { error: 'raw_body_missing' };
          return;
        }

        const signature =
          ctx.get(SIGNATURE_HEADER) ||
          (typeof ctx.request.headers[SIGNATURE_HEADER] === 'string'
            ? ctx.request.headers[SIGNATURE_HEADER]
            : undefined) ||
          (typeof ctx.request.headers['logto-signature-sha-256'] === 'string'
            ? ctx.request.headers['logto-signature-sha-256']
            : undefined);

        if (!verifyLogtoWebhookSignature(raw, signingKey, signature)) {
          ctx.status = 401;
          ctx.body = { error: 'invalid_signature' };
          return;
        }

        let payload: unknown = ctx.request.body;
        if (!payload || typeof payload !== 'object') {
          try {
            payload = JSON.parse(raw.toString('utf8'));
          } catch {
            payload = {};
          }
        }

        try {
          await handleDirectorySyncEvent(strapi, payload);
          ctx.status = 200;
          ctx.body = { ok: true };
        } catch (e) {
          strapi.log.error('[portal-app-auth] webhook handler error', e);
          ctx.status = 500;
          ctx.body = { error: 'handler_error' };
        }
      },
      config: { auth: false },
    },
  ]);

  strapi.log.info(`[portal-app-auth] Logto webhook: POST ${WEBHOOK_PATH}`);
}
