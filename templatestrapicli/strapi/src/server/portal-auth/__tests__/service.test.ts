import assert from 'node:assert/strict';
import test from 'node:test';
import type { Core } from '@strapi/strapi';
import { PortalSsoError } from '../errors';
import { createPortalAppAuthService } from '../service';

function createStrapiMock(config: Record<string, unknown> = {}) {
  return {
    config: {
      get: (key: string, defaultValue?: unknown) => {
        if (Object.prototype.hasOwnProperty.call(config, key)) {
          return config[key];
        }
        return defaultValue;
      },
    },
    log: { info() {}, warn() {}, error() {} },
  } as unknown as Core.Strapi;
}

test('public API exposes resolveOrCreateFromOidc and buildAccessDeniedRedirectUrl, not email asserts', () => {
  const api = createPortalAppAuthService(createStrapiMock());
  assert.equal(typeof api.isEnabled, 'function');
  assert.equal(typeof api.resolveOrCreateFromOidc, 'function');
  assert.equal(typeof api.buildAccessDeniedRedirectUrl, 'function');
  assert.equal(typeof api.clearAdminSessionCookies, 'function');
  assert.equal(typeof api.deniedMessage, 'function');
  assert.equal(
    'assertAuthorizedForEmail' in api,
    false,
    'old email authorize path must be removed',
  );
  assert.equal('assertAuthorizedForOidcUser' in api, false);
  assert.equal('resolveOidcRoles' in api, false);
  assert.equal('syncAdminUserFromOidc' in api, false);
});

test('resolveOrCreateFromOidc throws oauth2_failed when sub is missing', async () => {
  const api = createPortalAppAuthService(createStrapiMock());
  await assert.rejects(
    () => api.resolveOrCreateFromOidc({}),
    (err: unknown) => {
      assert.ok(err instanceof PortalSsoError);
      assert.equal(err.code, 'oauth2_failed');
      assert.equal(err.detail, 'Missing OIDC subject (sub)');
      return true;
    },
  );
});

test('resolveOrCreateFromOidc throws oauth2_failed when sub is empty', async () => {
  const api = createPortalAppAuthService(createStrapiMock());
  await assert.rejects(
    () => api.resolveOrCreateFromOidc({ sub: '' }),
    (err: unknown) => {
      assert.ok(err instanceof PortalSsoError);
      assert.equal(err.code, 'oauth2_failed');
      return true;
    },
  );
});

test('buildAccessDeniedRedirectUrl appends ?error= code', () => {
  const api = createPortalAppAuthService(
    createStrapiMock({ 'server.url': 'https://cms.example.com' }),
  );
  assert.equal(
    api.buildAccessDeniedRedirectUrl('phone_missing'),
    'https://cms.example.com/portal-access-denied?error=phone_missing',
  );
});

test('buildAccessDeniedRedirectUrl defaults empty code to oauth2_failed', () => {
  const api = createPortalAppAuthService(createStrapiMock({ 'server.url': '' }));
  assert.equal(
    api.buildAccessDeniedRedirectUrl(''),
    '/portal-access-denied?error=oauth2_failed',
  );
});

test('clearAdminSessionCookies expires admin and oidc cookies', () => {
  const calls: Array<{ name: string; value: string; options: Record<string, unknown> }> = [];
  const ctx = {
    cookies: {
      set: (name: string, value: string, options: Record<string, unknown>) => {
        calls.push({ name, value, options });
      },
    },
    request: { secure: false },
  };
  const api = createPortalAppAuthService(createStrapiMock());
  api.clearAdminSessionCookies(ctx, createStrapiMock({ environment: 'development' }));
  const names = calls.map((c) => c.name);
  assert.deepEqual(names, [
    'strapi_admin_refresh',
    'oidc_authenticated',
    'oidc_access_token',
    'oidc_user_email',
  ]);
  for (const call of calls) {
    assert.equal(call.value, '');
    assert.equal(call.options.maxAge, 0);
  }
  assert.equal(calls[0].options.path, '/admin');
});
