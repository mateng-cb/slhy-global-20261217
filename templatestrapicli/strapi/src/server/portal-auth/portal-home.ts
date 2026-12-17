import type { Core } from '@strapi/strapi';

const DEFAULT_PORTAL_HOME_URL = 'https://portal.example.com';

export function getPortalHomeUrl(): string {
  const fromEnv = (process.env.PORTAL_HOME_URL || '').trim();
  return fromEnv || DEFAULT_PORTAL_HOME_URL;
}

/**
 * Strapi Admin 登录页（仅门户 SSO 按钮入口）
 */
export function getAdminLoginUrl(strapi?: Core.Strapi): string {
  const pluginConfig =
    (strapi?.config?.get?.('plugin::strapi-plugin-oidc') as { OIDC_PUBLIC_URL?: string } | undefined) ||
    {};
  const publicUrl = String(
    pluginConfig.OIDC_PUBLIC_URL || process.env.OIDC_PUBLIC_URL || 'http://localhost:1337',
  ).replace(/\/+$/, '');
  const adminPathRaw = strapi?.config?.get?.('admin.url') || '/admin';
  const adminPath =
    typeof adminPathRaw === 'string' && adminPathRaw.length > 0
      ? adminPathRaw.replace(/\/+$/, '') || '/admin'
      : '/admin';
  return `${publicUrl}${adminPath}/auth/login`;
}

export { DEFAULT_PORTAL_HOME_URL };
