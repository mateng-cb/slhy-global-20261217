import type { Core } from '@strapi/strapi';
import { isKnownErrorCode, messageForErrorCode } from './errors';
import { getAdminLoginUrl } from './portal-home';

/** 独立 HTML 页，避免被 Admin SPA 吞掉 */
export const PORTAL_ACCESS_DENIED_PATH = '/portal-access-denied';

export function getPortalAccessDeniedUrl(strapi: Core.Strapi): string {
  const publicUrl = String(strapi.config.get('server.url') || '').replace(/\/+$/, '');
  if (publicUrl) {
    return `${publicUrl}${PORTAL_ACCESS_DENIED_PATH}`;
  }
  return PORTAL_ACCESS_DENIED_PATH;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function resolveErrorFromQuery(query: unknown): { code: string; message: string } {
  const raw =
    query && typeof query === 'object' && 'error' in query && typeof query.error === 'string'
      ? query.error
      : '';
  if (isKnownErrorCode(raw)) {
    return { code: raw, message: messageForErrorCode(raw) };
  }
  return {
    code: 'oauth2_failed',
    message: messageForErrorCode(raw || 'oauth2_failed'),
  };
}

function titleForCode(code: string): string {
  switch (code) {
    case 'account_disabled':
      return '账号已停用';
    case 'app_unauthorized':
      return '未获应用授权';
    case 'phone_missing':
      return '未绑定手机号';
    case 'logto_user_mismatch':
      return '账号绑定冲突';
    case 'access_denied':
      return '已取消登录';
    default:
      return '登录失败';
  }
}

export function renderPortalAccessDeniedHtml(options: {
  loginUrl: string;
  detailMessage: string;
  title?: string;
}): string {
  const loginUrl = escapeHtml(options.loginUrl);
  const detail = escapeHtml(options.detailMessage);
  const title = escapeHtml(options.title || '您没有权限访问此应用');

  return `<!DOCTYPE html>
<html lang="zh-Hans">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title} · 示例 CMS</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      background: linear-gradient(160deg, #f6f6f9 0%, #ececf4 45%, #e8e8f0 100%);
      color: #32324d;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .card {
      width: 100%;
      max-width: 520px;
      background: #fff;
      border-radius: 8px;
      box-shadow: 0 4px 24px rgba(33, 33, 52, 0.12);
      padding: 40px 36px 36px;
      text-align: center;
    }
    .icon {
      width: 64px;
      height: 64px;
      margin: 0 auto 20px;
      border-radius: 50%;
      background: #fcecea;
      color: #d02b20;
      font-size: 32px;
      line-height: 64px;
      font-weight: 600;
    }
    h1 {
      margin: 0 0 12px;
      font-size: 22px;
      font-weight: 600;
      color: #212134;
    }
    .lead {
      margin: 0 0 16px;
      font-size: 16px;
      line-height: 1.6;
      color: #4a4a6a;
    }
    .detail {
      margin: 0 0 28px;
      padding: 14px 16px;
      text-align: left;
      font-size: 14px;
      line-height: 1.65;
      color: #666687;
      background: #f6f6f9;
      border-radius: 6px;
      border: 1px solid #eaeaef;
    }
    .actions {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    a.btn {
      display: inline-block;
      padding: 12px 20px;
      border-radius: 4px;
      font-size: 14px;
      font-weight: 600;
      text-decoration: none;
      transition: background 0.15s ease;
    }
    a.btn-primary {
      background: #4945ff;
      color: #fff;
    }
    a.btn-primary:hover {
      background: #3f3ad8;
    }
    a.btn-ghost {
      color: #666687;
      border: 1px solid #dcdce4;
      background: #fff;
    }
    a.btn-ghost:hover {
      background: #f6f6f9;
    }
    .brand {
      margin-top: 28px;
      font-size: 12px;
      color: #a5a5ba;
      letter-spacing: 0.02em;
    }
  </style>
</head>
<body>
  <main class="card" role="main">
    <div class="icon" aria-hidden="true">!</div>
    <h1>${title}</h1>
    <p class="lead">如需访问本系统，请通过<strong>统一门户</strong>开通授权后重新登录。</p>
    <p class="detail">${detail}</p>
    <div class="actions">
      <a class="btn btn-primary" href="${loginUrl}">返回登录页</a>
      <a class="btn btn-ghost" href="${loginUrl}">使用其他账号</a>
    </div>
    <p class="brand">示例内容管理系统</p>
  </main>
</body>
</html>`;
}

export function registerPortalAccessDeniedRoute(strapi: Core.Strapi) {
  const loginUrl = getAdminLoginUrl(strapi);

  strapi.server.routes([
    {
      method: 'GET',
      path: PORTAL_ACCESS_DENIED_PATH,
      handler: (ctx: { query?: unknown; set: (k: string, v: string) => void; body?: string }) => {
        const { code, message } = resolveErrorFromQuery(ctx.query);
        ctx.set('Content-Type', 'text/html; charset=utf-8');
        ctx.body = renderPortalAccessDeniedHtml({
          loginUrl,
          detailMessage: message,
          title: titleForCode(code),
        });
      },
      config: { auth: false },
    },
  ]);

  strapi.log.info(`[portal-app-auth] Access denied page: ${getPortalAccessDeniedUrl(strapi)}`);
}
