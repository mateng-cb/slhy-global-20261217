const DENY_MESSAGE =
  '如需使用本系统，请联系贵司管理员在「应用门户」中为您开通 示例 CMS 的应用授权。开通后请重新登录。';

export function getPortalAppClientId(strapi: { config: { get: (key: string) => unknown } }): string {
  const pluginConfig = strapi.config.get('plugin::strapi-plugin-oidc') as { OIDC_CLIENT_ID?: string } | undefined;
  return (pluginConfig?.OIDC_CLIENT_ID || process.env.OIDC_CLIENT_ID || '').trim();
}

export function isPortalAppAuthEnabled(): boolean {
  if (process.env.PORTAL_APP_AUTH_ENABLED === 'false') {
    return false;
  }
  if (process.env.OIDC_ENABLED === 'false') {
    return false;
  }
  const hasMgmt =
    Boolean(process.env.LOGTO_MANAGEMENT_CLIENT_ID) &&
    Boolean(process.env.LOGTO_MANAGEMENT_CLIENT_SECRET) &&
    Boolean(process.env.LOGTO_ENDPOINT);
  return hasMgmt;
}

export function clientIdAuthorized(
  customData: Record<string, unknown>,
  clientId: string,
): boolean {
  if (!clientId) {
    return false;
  }
  const raw = customData.authorized_apps;
  if (!Array.isArray(raw)) {
    return false;
  }

  for (const item of raw) {
    if (typeof item === 'string' && item === clientId) {
      return true;
    }
    if (item && typeof item === 'object') {
      const record = item as { client_id?: string; status?: string };
      if (record.client_id !== clientId) {
        continue;
      }
      if (!record.status || record.status === 'authorized') {
        return true;
      }
    }
  }
  return false;
}

export function portalAuthDeniedMessage(): string {
  return DENY_MESSAGE;
}
