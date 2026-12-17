import type { Core } from '@strapi/strapi';
import type { Context, Next } from 'koa';

const CM_READ = 'plugin::content-manager.explorer.read';
const CM_CREATE = 'plugin::content-manager.explorer.create';

/** 同一用户两次诊断日志最短间隔（避免一次打开后台并发多个 permissions 请求刷屏） */
const LOG_DEBOUNCE_MS = 15_000;

type AdminPermission = {
  action: string;
  subject?: string | null;
};

const lastLoggedAtByUserId = new Map<number, number>();

function canSeeInContentManagerSidebar(
  permissions: AdminPermission[],
  uid: string
): { ok: boolean; via: string[] } {
  const via: string[] = [];
  for (const p of permissions) {
    if (p.subject !== uid) continue;
    if (p.action === CM_READ) via.push('read');
    if (p.action === CM_CREATE) via.push('create');
  }
  return { ok: via.length > 0, via };
}

function apiContentTypes(strapi: Core.Strapi) {
  return Object.values(strapi.contentTypes)
    .filter((model) => {
      const uid = model.uid;
      return (
        (model.kind === 'collectionType' || model.kind === 'singleType') &&
        uid.startsWith('api::')
      );
    })
    .sort((a, b) => a.uid.localeCompare(b.uid));
}

function isMePermissionsRequest(ctx: Context): boolean {
  if (ctx.method !== 'GET') return false;
  const path = ctx.path || ctx.url || '';
  return path.includes('/users/me/permissions');
}

function shouldLogForUser(userId: number): boolean {
  const now = Date.now();
  const prev = lastLoggedAtByUserId.get(userId) ?? 0;
  if (now - prev < LOG_DEBOUNCE_MS) return false;
  lastLoggedAtByUserId.set(userId, now);
  return true;
}

/** 与 GET /admin/users/me/permissions + Content Manager 侧栏判定一致 */
export async function logContentManagerAccessForAdminUser(
  strapi: Core.Strapi,
  userId: number,
  meta?: { trigger?: string; provider?: string }
) {
  const user = await strapi.db.query('admin::user').findOne({
    where: { id: userId },
    populate: ['roles'],
  });

  if (!user) {
    strapi.log.warn(`[admin-perm-debug] 用户 id=${userId} 在库里不存在`);
    return;
  }

  const email = String(user.email ?? '').toLowerCase();
  const roles = (user.roles ?? []) as Array<{ id: number; name: string; code?: string }>;
  const roleLabel = roles.map((r) => `${r.name}${r.code ? ` (${r.code})` : ''}`).join(', ') || '(无角色)';

  const permissionService = strapi.service('admin::permission') as {
    findUserPermissions: (user: { id: number }) => Promise<AdminPermission[]>;
  };
  const permissions = await permissionService.findUserPermissions({ id: user.id });
  const explorer = permissions.filter((p) => p.action.startsWith('plugin::content-manager.explorer.'));

  const extra = [
    meta?.trigger ? `trigger=${meta.trigger}` : '',
    meta?.provider ? `provider=${meta.provider}` : '',
  ]
    .filter(Boolean)
    .join(' ');

  strapi.log.info(
    `[admin-perm-debug] 当前用户 user=${email} id=${user.id} roles=${roleLabel}${extra ? ` ${extra}` : ''} ` +
      `totalPermissions=${permissions.length} contentManagerExplorer=${explorer.length}`
  );

  if (roles.some((r) => r.code === 'strapi-super-admin')) {
    strapi.log.info('[admin-perm-debug] Super Admin：侧栏应显示全部 api Content Types');
    return;
  }

  const lines: string[] = [];
  for (const model of apiContentTypes(strapi)) {
    const { ok, via } = canSeeInContentManagerSidebar(permissions, model.uid);
    const name = model.info?.displayName ?? model.uid;
    lines.push(
      ok
        ? `  OK   ${model.uid} (${name}) via=${via.join('|')}`
        : `  MISS ${model.uid} (${name}) 需要 ${CM_READ} 或 ${CM_CREATE}`
    );
  }

  strapi.log.info('[admin-perm-debug] Content Manager 侧栏:\n' + lines.join('\n'));

  const sample = explorer
    .filter((p) => p.action === CM_READ || p.action === CM_CREATE)
    .map((p) => `    ${p.action} :: ${p.subject ?? ''}`);
  if (sample.length) {
    strapi.log.info('[admin-perm-debug] explorer.read/create 全部:\n' + sample.join('\n'));
  }

  const newsRead = permissions.find(
    (p) => p.action === CM_READ && p.subject === 'api::page.page'
  ) as AdminPermission & { properties?: { fields?: string[] } };
  const newsFields = newsRead?.properties?.fields;
  if (newsFields) {
    strapi.log.info(
      `[admin-perm-debug] News read 已授权字段 (${newsFields.length}): ${newsFields.join(', ')}`
    );
    const required = ['categories', 'newsRegion', 'year', 'legacyId'];
    const missing = required.filter((f) => !newsFields.includes(f));
    if (missing.length) {
      strapi.log.warn(
        `[admin-perm-debug] News read 缺少字段权限（编辑页会 No permission）: ${missing.join(', ')}`
      );
    }
  } else if (newsRead) {
    strapi.log.info('[admin-perm-debug] News read 未限制 fields（全部字段可读）');
  }
}

async function maybeLogFromContext(strapi: Core.Strapi, ctx: Context, trigger: string, provider?: string) {
  const stateUser = ctx.state?.user as { id?: number } | undefined;
  const userId = stateUser?.id;
  if (userId == null) return;
  if (!shouldLogForUser(Number(userId))) return;

  try {
    await logContentManagerAccessForAdminUser(strapi, Number(userId), { trigger, provider });
  } catch (err) {
    strapi.log.warn(`[admin-perm-debug] 打印失败: ${err instanceof Error ? err.message : String(err)}`);
  }
}

/**
 * - 登录成功（admin.auth.success，含 SSO）
 * - 已登录刷新后台时 GET /admin/users/me/permissions（与后台实际鉴权同一时刻）
 * ADMIN_PERM_DEBUG=0 关闭
 */
export function registerAdminPermDebug(strapi: Core.Strapi) {
  if (process.env.ADMIN_PERM_DEBUG === '0') return;

  strapi.log.info(
    '[admin-perm-debug] 已启用：登录或刷新后台（拉取 /users/me/permissions）时会在本终端打印权限'
  );

  strapi.eventHub.on(
    'admin.auth.success',
    async (payload: { user?: { id?: number }; provider?: string }) => {
      const id = payload?.user?.id;
      if (id == null) return;
      lastLoggedAtByUserId.delete(Number(id));
      try {
        await logContentManagerAccessForAdminUser(strapi, Number(id), {
          trigger: 'login',
          provider: typeof payload.provider === 'string' ? payload.provider : undefined,
        });
        lastLoggedAtByUserId.set(Number(id), Date.now());
      } catch (err) {
        strapi.log.warn(`[admin-perm-debug] 打印失败: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  );

  strapi.server.use(async (ctx: Context, next: Next) => {
    await next();
    if (!isMePermissionsRequest(ctx)) return;
    const stateUser = ctx.state?.user as { id?: number } | undefined;
    if (stateUser?.id == null) {
      strapi.log.warn(
        `[admin-perm-debug] 命中 ${ctx.method} ${ctx.path} 但无 ctx.state.user（中间件顺序或鉴权未挂上）`
      );
      return;
    }
    await maybeLogFromContext(strapi, ctx, 'GET /users/me/permissions');
  });
}
