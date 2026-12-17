import type { Core } from '@strapi/strapi';
import { getLogtoUserProfile, getLogtoUserCustomData } from './logto-management';
import { clientIdAuthorized, getPortalAppClientId } from './authorized-apps';
import { findBindingByLogtoUserId } from './bindings';
import { setAdminActive } from './sso-resolve';

export type ParsedWebhookPayload = {
  event: string;
  logtoUserId: string | null;
  isSuspended: boolean;
};

export function parseWebhookPayload(payload: unknown): ParsedWebhookPayload {
  const p = payload as Record<string, unknown> | null | undefined;
  const event = typeof p?.event === 'string' ? p.event : '';
  const data =
    p?.data && typeof p.data === 'object' && p.data !== null
      ? (p.data as Record<string, unknown>)
      : {};
  const params =
    p?.params && typeof p.params === 'object' && p.params !== null
      ? (p.params as Record<string, unknown>)
      : {};
  const logtoUserId =
    (typeof data.id === 'string' && data.id) ||
    (typeof params.userId === 'string' && params.userId) ||
    null;
  const isSuspended = data.isSuspended === true;
  return { event, logtoUserId, isSuspended };
}

export async function disableByLogtoUserId(
  strapi: Core.Strapi,
  logtoUserId: string,
): Promise<{ found: false } | { found: true; adminUserId: number | string }> {
  const binding = await findBindingByLogtoUserId(strapi, logtoUserId);
  if (!binding) {
    strapi.log.info(`[portal-app-auth] webhook: no local binding for logtoUserId=${logtoUserId}`);
    return { found: false };
  }
  await setAdminActive(strapi, binding.admin_user_id, false);
  strapi.log.info(
    `[portal-app-auth] webhook: disabled admin_user_id=${binding.admin_user_id} logtoUserId=${logtoUserId}`,
  );
  return { found: true, adminUserId: binding.admin_user_id };
}

export async function syncEnableOrDisable(
  strapi: Core.Strapi,
  logtoUserId: string,
): Promise<
  | { found: false }
  | { found: true; error: true }
  | { found: true; disabled: true; reason?: 'user_missing' }
  | { found: true; disabled: true }
  | { found: true; enabled: true }
> {
  const binding = await findBindingByLogtoUserId(strapi, logtoUserId);
  if (!binding) {
    strapi.log.info(`[portal-app-auth] webhook: no local binding for logtoUserId=${logtoUserId}`);
    return { found: false };
  }

  let profile;
  try {
    profile = await getLogtoUserProfile(logtoUserId);
  } catch (e) {
    strapi.log.error('[portal-app-auth] webhook: profile fetch failed', e);
    return { found: true, error: true };
  }

  if (!profile) {
    await setAdminActive(strapi, binding.admin_user_id, false);
    return { found: true, disabled: true, reason: 'user_missing' };
  }

  let customData: Record<string, unknown> = {};
  try {
    customData = (await getLogtoUserCustomData(logtoUserId)) as Record<string, unknown>;
  } catch (e) {
    strapi.log.warn('[portal-app-auth] webhook: custom-data failed; treat empty', e);
  }

  const clientId = getPortalAppClientId(strapi);
  const hasApp = clientId ? clientIdAuthorized(customData, clientId) : false;
  const suspended = profile.isSuspended === true;

  if (suspended || !hasApp) {
    await setAdminActive(strapi, binding.admin_user_id, false);
    strapi.log.info(
      `[portal-app-auth] webhook: disable admin_user_id=${binding.admin_user_id} suspended=${suspended} hasApp=${hasApp}`,
    );
    return { found: true, disabled: true };
  }

  await setAdminActive(strapi, binding.admin_user_id, true);
  strapi.log.info(
    `[portal-app-auth] webhook: enable admin_user_id=${binding.admin_user_id} logtoUserId=${logtoUserId}`,
  );
  return { found: true, enabled: true };
}

export async function handleDirectorySyncEvent(
  strapi: Core.Strapi,
  payload: unknown,
): Promise<{ ok: true; skipped?: true } | { ok: true }> {
  const { event, logtoUserId, isSuspended } = parseWebhookPayload(payload);
  if (!logtoUserId) {
    strapi.log.warn('[portal-app-auth] webhook: missing logto user id', { event });
    return { ok: true, skipped: true };
  }

  if (event === 'User.Deleted') {
    await disableByLogtoUserId(strapi, logtoUserId);
    return { ok: true };
  }

  if (event === 'User.SuspensionStatus.Updated' && isSuspended) {
    await disableByLogtoUserId(strapi, logtoUserId);
    return { ok: true };
  }

  if (
    event === 'User.Data.Updated' ||
    event === 'User.SuspensionStatus.Updated' ||
    event.startsWith('User.')
  ) {
    await syncEnableOrDisable(strapi, logtoUserId);
    return { ok: true };
  }

  strapi.log.info(`[portal-app-auth] webhook: ignore event=${event}`);
  return { ok: true, skipped: true };
}
