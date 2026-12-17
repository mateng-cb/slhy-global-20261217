import type { Core } from '@strapi/strapi';
import { contentTypes } from '@strapi/utils';

const EDITOR_ROLE_CODE = 'strapi-editor';
const AUTHOR_ROLE_CODE = 'strapi-author';

const FIELD_ACTIONS = new Set([
  'plugin::content-manager.explorer.read',
  'plugin::content-manager.explorer.create',
  'plugin::content-manager.explorer.update',
]);

/** 与 admin 内置 getNestedFields 一致：可授权字段路径（含 component 子字段） */
function getAuthorizableFieldPaths(strapi: Core.Strapi, uid: string): string[] {
  const model = strapi.contentTypes[uid];
  if (!model) return [];

  const hidden = new Set(contentTypes.getNonVisibleAttributes(model));
  const paths: string[] = [];

  const walk = (
    schema: { attributes: Record<string, { type?: string; component?: string; required?: boolean }> },
    prefix: string,
    depth: number
  ) => {
    if (depth <= 0) return;
    for (const [key, attr] of Object.entries(schema.attributes)) {
      if (hidden.has(key) && !prefix) continue;
      const path = prefix ? `${prefix}.${key}` : key;
      if (attr.type === 'component' && attr.component) {
        const comp = strapi.components[attr.component];
        if (comp) walk(comp, path, depth - 1);
        else paths.push(path);
      } else {
        paths.push(path);
      }
    }
  };

  walk(model, '', 15);
  return [...new Set(paths)];
}

function mergeFieldLists(existing: string[] | undefined, target: string[]): string[] {
  return [...new Set([...(existing ?? []), ...target])].sort();
}

/**
 * 新增 schema 字段后，Editor 上「类型可读」但单字段仍 No permission —— 需补齐 properties.fields。
 * 设 SYNC_EDITOR_FIELD_PERMISSIONS=0 可关闭。
 */
export async function syncEditorContentManagerFieldPermissions(strapi: Core.Strapi) {
  if (process.env.SYNC_EDITOR_FIELD_PERMISSIONS === '0') return;

  const roleCodes = [EDITOR_ROLE_CODE, AUTHOR_ROLE_CODE];
  const apiUids = Object.keys(strapi.contentTypes).filter((uid) => uid.startsWith('api::'));

  let totalUpdated = 0;

  for (const code of roleCodes) {
    const role = await strapi.db.query('admin::role').findOne({ where: { code } });
    if (!role) continue;

    for (const uid of apiUids) {
      const allFields = getAuthorizableFieldPaths(strapi, uid);
      if (allFields.length === 0) continue;

      const perms = await strapi.db.query('admin::permission').findMany({
        where: {
          role: { id: role.id },
          subject: uid,
          action: { $in: [...FIELD_ACTIONS] },
        },
      });

      for (const perm of perms) {
        if (!FIELD_ACTIONS.has(perm.action)) continue;
        const props = (perm.properties ?? {}) as { fields?: string[] };
        const merged = mergeFieldLists(props.fields, allFields);
        const before = [...(props.fields ?? [])].sort().join(',');
        const after = merged.join(',');
        if (before === after) continue;

        await strapi.db.query('admin::permission').update({
          where: { id: perm.id },
          data: { properties: { ...props, fields: merged } },
        });
        totalUpdated += 1;

        const added = allFields.filter((f) => !(props.fields ?? []).includes(f));
        if (added.length) {
          strapi.log.info(
            `[field-perm] 角色 ${code} ${uid} action=${perm.action} 补齐字段: ${added.join(', ')}`
          );
        }
      }
    }
  }

  if (totalUpdated > 0) {
    strapi.log.info(`[field-perm] 已更新 ${totalUpdated} 条字段级权限，请重新登录后台`);
  }
}
