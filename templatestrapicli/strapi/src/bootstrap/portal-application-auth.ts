import type { Core } from '@strapi/strapi';
import {
  PORTAL_ACCESS_DENIED_PATH,
  registerPortalAccessDeniedRoute,
} from '../server/portal-auth/access-denied-page';
import {
  PORTAL_LOGGED_OUT_PATH,
  registerPortalLoggedOutRoute,
} from '../server/portal-auth/logged-out-page';
import { getPortalHomeUrl } from '../server/portal-auth/portal-home';
import { createPortalAppAuthService } from '../server/portal-auth/service';
import { ensureBindingsTable } from '../server/portal-auth/bindings';
import { registerLogtoWebhookRoute } from '../server/portal-auth/webhook';

function envBool(name: string, defaultValue: boolean): boolean {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return defaultValue;
  return ['1', 'true', 'yes', 'on'].includes(raw.trim().toLowerCase());
}

function isAdminLoginPath(path: string, adminUrl: string): boolean {
  const base = adminUrl.replace(/\/+$/, '') || '/admin';
  return (
    path === `${base}/auth/login` ||
    path.startsWith(`${base}/auth/login/`) ||
    path === `${base}/auth/register` ||
    path.startsWith(`${base}/auth/register/`) ||
    path === `${base}/auth/forgot-password` ||
    path.startsWith(`${base}/auth/forgot-password/`) ||
    // Strapi Admin password-login API routes. OIDC routes are allow-listed below.
    path === '/admin/login' ||
    path === '/admin/register-admin' ||
    path === '/admin/register' ||
    path === '/admin/forgot-password' ||
    path === '/admin/reset-password'
  );
}

export function registerPortalApplicationAuth(strapi: Core.Strapi) {
  registerPortalAccessDeniedRoute(strapi);
  registerPortalLoggedOutRoute(strapi);
  registerLogtoWebhookRoute(strapi);

  const portalAppAuth = createPortalAppAuthService(strapi);
  strapi.portalAppAuth = portalAppAuth;

  ensureBindingsTable(strapi).catch((e) => {
    strapi.log.error('[portal-app-auth] Failed to ensure admin_logto_bindings table', e);
  });

  const rawAdminUrl = strapi.config.get('admin.url');
  const adminUrl = typeof rawAdminUrl === 'string' && rawAdminUrl.length > 0 ? rawAdminUrl : '/admin';
  const OIDC_PREFIX = '/strapi-plugin-oidc';
  const portalHomeUrl = getPortalHomeUrl();

  // ADMIN_PASSWORD_LOGIN_ENABLED=false 时关闭账号密码登录；旧变量仅作兼容。
  const passwordLoginEnabled = envBool('ADMIN_PASSWORD_LOGIN_ENABLED', true);
  const legacyBlockAdminLogin = envBool('PORTAL_BLOCK_ADMIN_LOGIN', false);
  const blockAdminLogin = !passwordLoginEnabled || legacyBlockAdminLogin;
  if (blockAdminLogin) {
    strapi.log.info(`[portal-app-auth] Admin login page blocked → ${portalHomeUrl}`);
  } else {
    strapi.log.info('[portal-app-auth] Admin password login enabled (portal SSO button when OIDC is enabled)');
  }

  if (!portalAppAuth.isEnabled()) {
    strapi.log.info(
      '[portal-app-auth] Disabled (set LOGTO_MANAGEMENT_* and PORTAL_APP_AUTH_ENABLED=true to enforce)',
    );
  } else {
    strapi.log.info(
      '[portal-app-auth] Enabled — phone-based SSO + webhook directory sync (handbook)',
    );
  }

  const middleware = async (
    ctx: {
      request: { path: string; method: string };
      redirect: (url: string) => void;
    },
    next: () => Promise<void>,
  ) => {
    const path = ctx.request.path;

    if (path === PORTAL_ACCESS_DENIED_PATH || path.startsWith(`${PORTAL_ACCESS_DENIED_PATH}/`)) {
      await next();
      return;
    }
    if (path === PORTAL_LOGGED_OUT_PATH || path.startsWith(`${PORTAL_LOGGED_OUT_PATH}/`)) {
      await next();
      return;
    }
    if (path.startsWith(OIDC_PREFIX)) {
      await next();
      return;
    }
    if (path.startsWith('/logto/webhook')) {
      await next();
      return;
    }

    if (blockAdminLogin && isAdminLoginPath(path, adminUrl)) {
      ctx.redirect(portalHomeUrl);
      return;
    }

    await next();
  };

  strapi.server.use(middleware);
}

declare module '@strapi/types/dist/core/strapi' {
  interface Strapi {
    portalAppAuth?: ReturnType<typeof createPortalAppAuthService>;
  }
}
