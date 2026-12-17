import type { Core } from '@strapi/strapi';
import { PortalSsoError } from './errors';
import { resolveOrCreate, type ResolveOrCreateResult } from './sso-resolve';
import { isPortalAppAuthEnabled, portalAuthDeniedMessage } from './authorized-apps';
import { getPortalAccessDeniedUrl } from './access-denied-page';

export type PortalAppAuthApi = {
  isEnabled: () => boolean;
  resolveOrCreateFromOidc: (userResponseData: Record<string, unknown>) => Promise<ResolveOrCreateResult>;
  buildAccessDeniedRedirectUrl: (code: string) => string;
  clearAdminSessionCookies: (
    ctx: {
      cookies: { set: (...args: unknown[]) => void };
      request?: { secure?: boolean };
    },
    strapi: Core.Strapi,
  ) => void;
  deniedMessage: () => string;
};

const ADMIN_REFRESH = 'strapi_admin_refresh';
const OIDC_ACCESS = 'oidc_access_token';
const OIDC_AUTH_FLAG = 'oidc_authenticated';
const OIDC_USER_EMAIL = 'oidc_user_email';

export function createPortalAppAuthService(strapi: Core.Strapi): PortalAppAuthApi {
  return {
    isEnabled: isPortalAppAuthEnabled,
    deniedMessage: portalAuthDeniedMessage,

    async resolveOrCreateFromOidc(userResponseData: Record<string, unknown>) {
      const logtoSub = userResponseData?.sub;
      if (typeof logtoSub !== 'string' || !logtoSub) {
        throw new PortalSsoError('oauth2_failed', 'Missing OIDC subject (sub)');
      }
      return resolveOrCreate(strapi, logtoSub);
    },

    buildAccessDeniedRedirectUrl(code: string) {
      const base = getPortalAccessDeniedUrl(strapi);
      const sep = base.includes('?') ? '&' : '?';
      return `${base}${sep}error=${encodeURIComponent(code || 'oauth2_failed')}`;
    },

    clearAdminSessionCookies(ctx, strapiInstance) {
      const isProduction = strapiInstance.config.get('environment') === 'production';
      const forceSecure =
        strapiInstance.config.get('plugin::strapi-plugin-oidc.OIDC_FORCE_SECURE_COOKIES') === true ||
        strapiInstance.config.get('plugin::strapi-plugin-oidc.OIDC_FORCE_SECURE_COOKIES') === 'true';
      const secure = Boolean(forceSecure) || (isProduction && Boolean(ctx.request?.secure));
      const domain =
        (strapiInstance.config.get('admin.auth.cookie.domain') as string | undefined) ||
        (strapiInstance.config.get('admin.auth.domain') as string | undefined) ||
        undefined;
      const adminPath = strapiInstance.config.get('admin.auth.cookie.path', '/admin') as string;
      const sameSite = strapiInstance.config.get('admin.auth.cookie.sameSite', 'lax') as
        | 'lax'
        | 'strict'
        | 'none';
      const expired = {
        httpOnly: true,
        maxAge: 0,
        expires: new Date(0),
        secure,
        sameSite,
        domain,
        overwrite: true,
      };
      ctx.cookies.set(ADMIN_REFRESH, '', { ...expired, path: adminPath });
      const root = { ...expired, path: '/' };
      ctx.cookies.set(OIDC_AUTH_FLAG, '', root);
      ctx.cookies.set(OIDC_ACCESS, '', root);
      ctx.cookies.set(OIDC_USER_EMAIL, '', root);
    },
  };
}
