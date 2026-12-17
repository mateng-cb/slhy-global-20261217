import type { Core } from '@strapi/strapi';

const DEFAULT_PORTAL_TO_STRAPI_ROLE_NAMES: Record<string, string[]> = {
  editor: ['Editor'],
  'super admin': ['Super Admin'],
  'super-admin': ['Super Admin'],
  administrator: ['Super Admin'],
};

function parseRoleMapEnv(): Record<string, string[]> {
  const raw = process.env.PORTAL_APP_ROLE_MAP?.trim();
  if (!raw) {
    return DEFAULT_PORTAL_TO_STRAPI_ROLE_NAMES;
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return DEFAULT_PORTAL_TO_STRAPI_ROLE_NAMES;
    }
    const out: Record<string, string[]> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (Array.isArray(value)) {
        out[key] = value.filter((v): v is string => typeof v === 'string');
      }
    }
    return Object.keys(out).length > 0 ? out : DEFAULT_PORTAL_TO_STRAPI_ROLE_NAMES;
  } catch {
    return DEFAULT_PORTAL_TO_STRAPI_ROLE_NAMES;
  }
}

export function extractPortalAppRoleIds(
  customData: Record<string, unknown>,
  clientId: string,
): string[] {
  const appRoles = customData.app_roles;
  if (!appRoles || typeof appRoles !== 'object' || Array.isArray(appRoles)) {
    return [];
  }
  const entry = (appRoles as Record<string, unknown>)[clientId];
  if (!Array.isArray(entry)) {
    return [];
  }
  const ids: string[] = [];
  for (const item of entry) {
    if (typeof item === 'string' && item.trim()) {
      ids.push(item.trim());
      continue;
    }
    if (item && typeof item === 'object') {
      const roleId = (item as { role_id?: string }).role_id;
      if (typeof roleId === 'string' && roleId.trim()) {
        ids.push(roleId.trim());
      }
    }
  }
  return ids;
}

export function mapPortalRoleIdsToStrapiRoleNames(portalRoleIds: string[]): string[] {
  const roleMap = parseRoleMapEnv();
  const names = new Set<string>();
  for (const id of portalRoleIds) {
    const trimmed = id.trim();
    const lower = trimmed.toLowerCase();
    const mapped =
      roleMap[trimmed] ?? roleMap[lower] ?? roleMap[lower.replace(/\s+/g, '-')];
    if (mapped?.length) {
      for (const name of mapped) {
        names.add(name);
      }
    } else {
      names.add(trimmed);
    }
  }
  return [...names];
}

export async function resolveStrapiAdminRolesByNames(
  strapi: Core.Strapi,
  candidateNames: string[],
): Promise<{ roles: string[]; fromGroupMapping: boolean; resolvedRoleNames: string[] }> {
  if (candidateNames.length === 0) {
    return { roles: [], fromGroupMapping: true, resolvedRoleNames: [] };
  }
  const matchedRoles = await strapi.db.query('admin::role').findMany({
    where: { name: { $in: candidateNames } },
    select: ['id', 'name'],
  });
  const nameToId = new Map(matchedRoles.map((r) => [r.name as string, String(r.id)]));
  const roles: string[] = [];
  const resolvedRoleNames: string[] = [];
  for (const name of candidateNames) {
    const roleId = nameToId.get(name);
    if (roleId) {
      roles.push(roleId);
      resolvedRoleNames.push(name);
    }
  }
  return { roles, fromGroupMapping: true, resolvedRoleNames };
}
