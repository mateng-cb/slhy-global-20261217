import assert from 'node:assert/strict';
import test from 'node:test';
import type { Core } from '@strapi/strapi';
import { ERROR_MESSAGES } from '../errors';
import {
  registerPortalAccessDeniedRoute,
  renderPortalAccessDeniedHtml,
  resolveErrorFromQuery,
} from '../access-denied-page';

test('resolveErrorFromQuery maps known error code to messageForErrorCode', () => {
  const result = resolveErrorFromQuery({ error: 'phone_missing' });
  assert.equal(result.code, 'phone_missing');
  assert.equal(result.message, ERROR_MESSAGES.phone_missing);
});

test('resolveErrorFromQuery falls back to oauth2_failed for unknown code', () => {
  const result = resolveErrorFromQuery({ error: 'not_a_real_code' });
  assert.equal(result.code, 'oauth2_failed');
  assert.equal(result.message, ERROR_MESSAGES.oauth2_failed);
});

test('resolveErrorFromQuery falls back when query is missing', () => {
  const result = resolveErrorFromQuery(undefined);
  assert.equal(result.code, 'oauth2_failed');
  assert.equal(result.message, ERROR_MESSAGES.oauth2_failed);
});

test('registerPortalAccessDeniedRoute renders ?error= message and admin login CTA', () => {
  let handler:
    | ((ctx: { query: Record<string, unknown>; set: () => void; body?: string }) => void)
    | undefined;
  const strapi = {
    config: {
      get: () => undefined,
    },
    server: {
      routes: (routes: Array<{ handler: typeof handler }>) => {
        handler = routes[0]?.handler;
      },
    },
    log: { info() {} },
  } as unknown as Core.Strapi;

  registerPortalAccessDeniedRoute(strapi);
  assert.equal(typeof handler, 'function');

  const ctx = {
    query: { error: 'phone_missing' },
    set() {},
    body: '',
  };
  handler!(ctx);

  assert.match(ctx.body, /未绑定手机号，请在统一门户补全/);
  assert.match(ctx.body, /未绑定手机号/);
  assert.match(ctx.body, /href="http:\/\/localhost:1337\/admin\/auth\/login"/);
  assert.match(ctx.body, /返回登录页/);
});

test('renderPortalAccessDeniedHtml includes title, detail, and loginUrl', () => {
  const html = renderPortalAccessDeniedHtml({
    loginUrl: 'https://portal.example/home',
    detailMessage: ERROR_MESSAGES.app_unauthorized,
    title: '未获应用授权',
  });
  assert.match(html, /未获应用授权/);
  assert.match(html, /未获该应用授权，请在统一门户开通/);
  assert.match(html, /href="https:\/\/portal\.example\/home"/);
});
