import crypto from 'node:crypto';
import type { Core } from '@strapi/strapi';
import { normalizePhone } from './phone';
import { PortalSsoError } from './errors';
import { getLogtoUserCustomData, getLogtoUserProfile } from './logto-management';
import { clientIdAuthorized, getPortalAppClientId } from './authorized-apps';
import {
  extractPortalAppRoleIds,
  mapPortalRoleIdsToStrapiRoleNames,
  resolveStrapiAdminRolesByNames,
} from './portal-app-roles';
import {
  findBindingByAdminUserId,
  findBindingByLogtoUserId,
  findBindingByPhone,
  upsertBinding,
} from './bindings';

export { normalizePhone };

type AdminRole = { id?: number | string; name?: string };

export type AdminUser = {
  id: number;
  username?: string | null;
  email?: string | null;
  isActive?: boolean;
  roles?: AdminRole[];
  registrationToken?: string;
};

export type ResolveOrCreateResult = {
  user: AdminUser;
  userCreated: boolean;
  rolesUpdated: boolean;
  resolvedRoleNames: string[];
};

function getDefaultRoleKey(): string {
  return (process.env.LOGTO_DEFAULT_ROLE_KEY || 'editor').trim() || 'editor';
}

function placeholderEmail(phone: string): string {
  return `${phone}@sso.local`;
}

function randomPassword(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export async function invalidateAdminSessions(
  strapi: Core.Strapi,
  adminUserId: number | string,
): Promise<void> {
  const sessionManager = strapi?.sessionManager as
    | (((o: string) => { invalidateRefreshToken: (u: string, d?: string) => Promise<void> }) & {
        hasOrigin?: (o: string) => boolean;
      })
    | undefined;
  if (!sessionManager || typeof sessionManager.hasOrigin !== 'function') return;
  if (!sessionManager.hasOrigin('admin')) return;
  await sessionManager('admin').invalidateRefreshToken(String(adminUserId));
}

export async function setAdminActive(
  strapi: Core.Strapi,
  adminUserId: number | string,
  isActive: boolean,
): Promise<void> {
  const active = Boolean(isActive);
  await strapi.db.query('admin::user').update({
    where: { id: adminUserId },
    data: { isActive: active },
  });
  if (!active) {
    await invalidateAdminSessions(strapi, adminUserId);
  }
}

async function loadAdminUser(strapi: Core.Strapi, adminUserId: number | string): Promise<AdminUser | null> {
  return strapi.db.query('admin::user').findOne({
    where: { id: adminUserId },
    populate: ['roles'],
  }) as Promise<AdminUser | null>;
}

export async function findLocalUserByPhone(
  strapi: Core.Strapi,
  phone: string,
): Promise<AdminUser | null> {
  const byBinding = await findBindingByPhone(strapi, phone);
  if (byBinding?.admin_user_id) {
    const user = await loadAdminUser(strapi, byBinding.admin_user_id);
    if (user) {
      return user;
    }
  }
  return strapi.db.query('admin::user').findOne({
    where: { username: phone },
    populate: ['roles'],
  }) as Promise<AdminUser | null>;
}

export async function findLocalUserByEmail(
  strapi: Core.Strapi,
  email: string,
): Promise<AdminUser | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) {
    return null;
  }
  return strapi.db.query('admin::user').findOne({
    where: { email: normalized },
    populate: ['roles'],
  }) as Promise<AdminUser | null>;
}

/**
 * Resolve local Admin: Logto binding → phone → email (production still has email-created users).
 */
export async function findLocalUser(
  strapi: Core.Strapi,
  opts: { logtoUserId: string; phone: string | null; email: string | null },
): Promise<AdminUser | null> {
  const byLogto = await findBindingByLogtoUserId(strapi, opts.logtoUserId);
  if (byLogto?.admin_user_id) {
    const user = await loadAdminUser(strapi, byLogto.admin_user_id);
    if (user) {
      return user;
    }
  }
  if (opts.phone) {
    const byPhone = await findLocalUserByPhone(strapi, opts.phone);
    if (byPhone) {
      return byPhone;
    }
  }
  if (opts.email) {
    return findLocalUserByEmail(strapi, opts.email);
  }
  return null;
}

function normalizeProfileEmail(profile: { primaryEmail?: string | null }): string | null {
  if (typeof profile.primaryEmail !== 'string') {
    return null;
  }
  const email = profile.primaryEmail.trim().toLowerCase();
  return email || null;
}

export async function bindOrCheckLogtoUserId(
  strapi: Core.Strapi,
  localUser: { id: number | string },
  logtoUserId: string,
  phone: string | null,
): Promise<void> {
  const byLogto = await findBindingByLogtoUserId(strapi, logtoUserId);
  if (byLogto && Number(byLogto.admin_user_id) !== Number(localUser.id)) {
    throw new PortalSsoError('logto_user_mismatch');
  }

  const byAdmin = await findBindingByAdminUserId(strapi, localUser.id);
  if (byAdmin && byAdmin.logto_user_id && byAdmin.logto_user_id !== logtoUserId) {
    throw new PortalSsoError('logto_user_mismatch');
  }

  await upsertBinding(strapi, {
    logtoUserId,
    adminUserId: localUser.id,
    phone: phone || null,
  });
}

async function resolveRolesForCreate(strapi: Core.Strapi, portalRoleIds: string[]) {
  const ids = portalRoleIds.length > 0 ? portalRoleIds : [getDefaultRoleKey()];
  const candidateNames = mapPortalRoleIdsToStrapiRoleNames(ids);
  let resolved = await resolveStrapiAdminRolesByNames(strapi, candidateNames);
  if (resolved.roles.length === 0) {
    const fallbackNames = mapPortalRoleIdsToStrapiRoleNames([getDefaultRoleKey()]);
    resolved = await resolveStrapiAdminRolesByNames(strapi, fallbackNames);
  }
  if (resolved.roles.length === 0) {
    strapi.log.warn(
      `[portal-app-auth] No Strapi roles for portalIds=[${ids.join(',')}] or default ${getDefaultRoleKey()}`,
    );
  }
  return resolved;
}

async function createAdminUser(
  strapi: Core.Strapi,
  input: {
    phone: string | null;
    email: string;
    firstname: string;
    lastname: string;
    roleIds: string[];
  },
): Promise<AdminUser> {
  const userService = strapi.service('admin::user') as {
    create: (data: Record<string, unknown>) => Promise<{ registrationToken: string }>;
    register: (data: Record<string, unknown>) => Promise<{ id: number }>;
  };
  const password = randomPassword();
  const firstname = input.firstname || 'SSO';
  const lastname = input.lastname || 'User';
  const createdUser = await userService.create({
    email: input.email.toLowerCase(),
    firstname,
    lastname,
    roles: input.roleIds,
  });
  const registered = await userService.register({
    registrationToken: createdUser.registrationToken,
    userInfo: {
      firstname,
      lastname,
      password,
    },
  });
  const username = input.phone || null;
  await strapi.db.query('admin::user').update({
    where: { id: registered.id },
    data: { ...(username ? { username } : {}), isActive: true },
  });
  const loaded = await loadAdminUser(strapi, registered.id);
  if (!loaded) {
    throw new Error(`admin user ${registered.id} missing after create`);
  }
  return loaded;
}

async function finishExistingUserLogin(
  strapi: Core.Strapi,
  local: AdminUser,
  opts: { logtoUserId: string; phone: string | null; hasApp: boolean },
): Promise<ResolveOrCreateResult> {
  await bindOrCheckLogtoUserId(strapi, local, opts.logtoUserId, opts.phone);
  if (!opts.hasApp) {
    await setAdminActive(strapi, local.id, false);
    throw new PortalSsoError('account_disabled');
  }
  if (local.isActive === false) {
    await setAdminActive(strapi, local.id, true);
  }
  if (opts.phone && local.username !== opts.phone) {
    try {
      await strapi.db.query('admin::user').update({
        where: { id: local.id },
        data: { username: opts.phone },
      });
    } catch (e) {
      strapi.log.warn('[portal-app-auth] Failed to set username to phone on resolve', e);
    }
  }
  const refreshed = await loadAdminUser(strapi, local.id);
  if (!refreshed) {
    throw new PortalSsoError('oauth2_failed', `admin user ${local.id} missing after resolve`);
  }
  return {
    user: refreshed,
    userCreated: false,
    rolesUpdated: false,
    resolvedRoleNames: roleNamesOf(refreshed),
  };
}

function roleNamesOf(user: AdminUser | null): string[] {
  return (user?.roles || []).map((r) => r.name).filter((name): name is string => Boolean(name));
}

export async function resolveOrCreate(
  strapi: Core.Strapi,
  logtoUserId: string,
): Promise<ResolveOrCreateResult> {
  if (!logtoUserId || typeof logtoUserId !== 'string') {
    throw new PortalSsoError('oauth2_failed', 'Missing Logto user id');
  }

  const clientId = getPortalAppClientId(strapi);
  const profile = await getLogtoUserProfile(logtoUserId);
  if (!profile) {
    throw new PortalSsoError('oauth2_failed', 'Logto user not found');
  }

  const phone = normalizePhone(profile.primaryPhone);
  const email = normalizeProfileEmail(profile);

  let customData: Record<string, unknown> = {};
  try {
    customData = await getLogtoUserCustomData(logtoUserId);
  } catch (e) {
    strapi.log.warn('[portal-app-auth] custom-data fetch failed; treat as empty', e);
    customData = {};
  }

  const hasApp = clientId ? clientIdAuthorized(customData, clientId) : false;
  const isSuspended = profile.isSuspended === true;

  const local = await findLocalUser(strapi, { logtoUserId, phone, email });

  if (isSuspended) {
    if (local) {
      await setAdminActive(strapi, local.id, false);
      try {
        await bindOrCheckLogtoUserId(strapi, local, logtoUserId, phone);
      } catch (e) {
        if (!(e instanceof PortalSsoError && e.code === 'logto_user_mismatch')) {
          throw e;
        }
      }
    }
    throw new PortalSsoError('account_disabled');
  }

  if (local) {
    return finishExistingUserLogin(strapi, local, { logtoUserId, phone, hasApp });
  }

  // No local user: need at least phone or email to create / identify.
  if (!phone && !email) {
    throw new PortalSsoError('phone_missing');
  }

  if (!hasApp) {
    throw new PortalSsoError('app_unauthorized');
  }

  const portalRoleIds = clientId ? extractPortalAppRoleIds(customData, clientId) : [];
  const resolved = await resolveRolesForCreate(strapi, portalRoleIds);
  const createEmail = email || placeholderEmail(phone as string);

  const firstname =
    (typeof profile.name === 'string' && profile.name.trim()) ||
    (typeof profile.username === 'string' && profile.username.trim()) ||
    'SSO';

  let user: AdminUser;
  try {
    user = await createAdminUser(strapi, {
      phone,
      email: createEmail,
      firstname,
      lastname: 'User',
      roleIds: resolved.roles,
    });
  } catch (e) {
    strapi.log.error('[portal-app-auth] Admin user create failed', e);
    throw new PortalSsoError('oauth2_failed', e instanceof Error ? e.message : String(e));
  }

  await upsertBinding(strapi, {
    logtoUserId,
    adminUserId: user.id,
    phone: phone || null,
  });

  strapi.log.info(
    `[portal-app-auth] Created admin user id=${user.id} phone=${phone || '-'} email=${createEmail} roles=[${resolved.resolvedRoleNames.join(',')}]`,
  );

  return {
    user,
    userCreated: true,
    rolesUpdated: true,
    resolvedRoleNames: resolved.resolvedRoleNames,
  };
}
