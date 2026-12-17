import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { Core } from '@strapi/strapi';
import { registerPortalApplicationAuth } from '../../../bootstrap/portal-application-auth';
import { PORTAL_ACCESS_DENIED_PATH } from '../access-denied-page';
import { PORTAL_LOGGED_OUT_PATH } from '../logged-out-page';
import { getPortalHomeUrl } from '../portal-home';
import { WEBHOOK_PATH } from '../webhook';
import { TABLE } from '../bindings';

type Route = { method?: string; path?: string };
type Middleware = (
  ctx: { request: { path: string; method: string }; redirect: (url: string) => void },
  next: () => Promise<void>,
) => Promise<void>;

function createStrapiMock(options: { hasTableError?: Error } = {}) {
  const routes: Route[] = [];
  const middlewares: Middleware[] = [];
  const logErrors: unknown[][] = [];
  let hasTableCalledWith: string | undefined;

  const strapi = {
    config: {
      get: (key: string, defaultValue?: unknown) => {
        if (key === 'admin.url') return '/admin';
        return defaultValue;
      },
    },
    log: {
      info() {},
      warn() {},
      error(...args: unknown[]) {
        logErrors.push(args);
      },
    },
    server: {
      routes: (r: Route[]) => {
        routes.push(...r);
      },
      use: (mw: Middleware) => {
        middlewares.push(mw);
      },
    },
    db: {
      connection: {
        fn: { now: () => 'NOW' },
        schema: {
          hasTable: async (name: string) => {
            hasTableCalledWith = name;
            if (options.hasTableError) {
              throw options.hasTableError;
            }
            return true;
          },
          createTable: async () => {},
        },
      },
    },
  } as unknown as Core.Strapi;

  return { strapi, routes, middlewares, logErrors, getHasTableCalledWith: () => hasTableCalledWith };
}

async function flushAsync() {
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));
}

async function invoke(
  mw: Middleware,
  path: string,
): Promise<{ nextCalled: boolean; redirectUrl: string | undefined }> {
  let nextCalled = false;
  let redirectUrl: string | undefined;
  await mw(
    {
      request: { path, method: 'GET' },
      redirect: (url: string) => {
        redirectUrl = url;
      },
    },
    async () => {
      nextCalled = true;
    },
  );
  return { nextCalled, redirectUrl };
}

function restoreEnv(key: string, previous: string | undefined) {
  if (previous === undefined) {
    delete process.env[key];
  } else {
    process.env[key] = previous;
  }
}

describe('portal-application-auth bootstrap', { concurrency: false }, () => {
test('registers Logto webhook route and assigns portalAppAuth', async () => {
  const { strapi, routes } = createStrapiMock();
  registerPortalApplicationAuth(strapi);
  await flushAsync();

  assert.ok(
    routes.some((r) => r.method === 'POST' && r.path === WEBHOOK_PATH),
    'expected POST /logto/webhook/user-suspension',
  );
  assert.equal(typeof strapi.portalAppAuth?.isEnabled, 'function');
  assert.equal(typeof strapi.portalAppAuth?.resolveOrCreateFromOidc, 'function');
});

test('ensureBindingsTable runs and logs failures without throwing', async () => {
  const { strapi, getHasTableCalledWith } = createStrapiMock();
  registerPortalApplicationAuth(strapi);
  await flushAsync();
  assert.equal(getHasTableCalledWith(), TABLE);

  const boom = new Error('db down');
  const failing = createStrapiMock({ hasTableError: boom });
  registerPortalApplicationAuth(failing.strapi);
  await flushAsync();
  assert.ok(
    failing.logErrors.some(
      (args) =>
        String(args[0]).includes('Failed to ensure admin_logto_bindings table') && args[1] === boom,
    ),
  );
});

test('middleware still registers when portal app auth is disabled', () => {
  const prev = process.env.PORTAL_APP_AUTH_ENABLED;
  process.env.PORTAL_APP_AUTH_ENABLED = 'false';
  try {
    const { strapi, middlewares } = createStrapiMock();
    registerPortalApplicationAuth(strapi);
    assert.equal(middlewares.length, 1);
  } finally {
    restoreEnv('PORTAL_APP_AUTH_ENABLED', prev);
  }
});

test('middleware passes through portal pages, OIDC, and logto webhook', async () => {
  const { strapi, middlewares } = createStrapiMock();
  registerPortalApplicationAuth(strapi);
  const mw = middlewares[0];
  assert.ok(mw);

  for (const path of [
    PORTAL_ACCESS_DENIED_PATH,
    `${PORTAL_ACCESS_DENIED_PATH}/`,
    PORTAL_LOGGED_OUT_PATH,
    `${PORTAL_LOGGED_OUT_PATH}/extra`,
    '/strapi-plugin-oidc/callback',
    '/logto/webhook',
    WEBHOOK_PATH,
  ]) {
    const { nextCalled, redirectUrl } = await invoke(mw, path);
    assert.equal(nextCalled, true, `expected next() for ${path}`);
    assert.equal(redirectUrl, undefined, `must not redirect ${path}`);
  }
});

test('PORTAL_BLOCK_ADMIN_LOGIN=true redirects admin login to portal home', async () => {
  const prevBlock = process.env.PORTAL_BLOCK_ADMIN_LOGIN;
  process.env.PORTAL_BLOCK_ADMIN_LOGIN = 'true';
  try {
    const { strapi, middlewares } = createStrapiMock();
    registerPortalApplicationAuth(strapi);
    const mw = middlewares[0];
    assert.ok(mw);
    const home = getPortalHomeUrl();

    for (const path of [
      '/admin/auth/login',
      '/admin/auth/login/extra',
      '/admin/auth/register',
      '/admin/auth/forgot-password',
    ]) {
      const { nextCalled, redirectUrl } = await invoke(mw, path);
      assert.equal(nextCalled, false, `must not next() for ${path}`);
      assert.equal(redirectUrl, home, `expected portal redirect for ${path}`);
    }

    const other = await invoke(mw, '/admin');
    assert.equal(other.nextCalled, true);
    assert.equal(other.redirectUrl, undefined);
  } finally {
    restoreEnv('PORTAL_BLOCK_ADMIN_LOGIN', prevBlock);
  }
});

test('ADMIN_PASSWORD_LOGIN_ENABLED=false blocks UI and API password-login paths', async () => {
  const prev = process.env.ADMIN_PASSWORD_LOGIN_ENABLED;
  process.env.ADMIN_PASSWORD_LOGIN_ENABLED = 'false';
  try {
    const { strapi, middlewares } = createStrapiMock();
    registerPortalApplicationAuth(strapi);
    const mw = middlewares[0];
    assert.ok(mw);
    const home = getPortalHomeUrl();

    for (const path of [
      '/admin/auth/login',
      '/admin/login',
      '/admin/register-admin',
      '/admin/register',
      '/admin/forgot-password',
      '/admin/reset-password',
    ]) {
      const { nextCalled, redirectUrl } = await invoke(mw, path);
      assert.equal(nextCalled, false, `must not next() for ${path}`);
      assert.equal(redirectUrl, home, `expected portal redirect for ${path}`);
    }
  } finally {
    restoreEnv('ADMIN_PASSWORD_LOGIN_ENABLED', prev);
  }
});

test('ADMIN_PASSWORD_LOGIN_ENABLED=true keeps password login open', async () => {
  const prev = process.env.ADMIN_PASSWORD_LOGIN_ENABLED;
  process.env.ADMIN_PASSWORD_LOGIN_ENABLED = 'true';
  try {
    const { strapi, middlewares } = createStrapiMock();
    registerPortalApplicationAuth(strapi);
    for (const path of ['/admin/auth/login', '/admin/login']) {
      const { nextCalled, redirectUrl } = await invoke(middlewares[0], path);
      assert.equal(nextCalled, true);
      assert.equal(redirectUrl, undefined);
    }
  } finally {
    restoreEnv('ADMIN_PASSWORD_LOGIN_ENABLED', prev);
  }
});

test('admin login is not redirected when PORTAL_BLOCK_ADMIN_LOGIN is unset', async () => {
  const prev = process.env.PORTAL_BLOCK_ADMIN_LOGIN;
  delete process.env.PORTAL_BLOCK_ADMIN_LOGIN;
  try {
    const { strapi, middlewares } = createStrapiMock();
    registerPortalApplicationAuth(strapi);
    const { nextCalled, redirectUrl } = await invoke(middlewares[0], '/admin/auth/login');
    assert.equal(nextCalled, true);
    assert.equal(redirectUrl, undefined);
  } finally {
    restoreEnv('PORTAL_BLOCK_ADMIN_LOGIN', prev);
  }
});
});
