import type { Core } from '@strapi/strapi';
import { getAdminLoginUrl } from './portal-home';

/** 独立 HTML 页：退出成功落地，避免回到 Admin 登录页 */
export const PORTAL_LOGGED_OUT_PATH = '/portal-logged-out';

export function getPortalLoggedOutUrl(strapi: Core.Strapi): string {
  const pluginConfig =
    (strapi.config.get('plugin::strapi-plugin-oidc') as {
      OIDC_POST_LOGOUT_REDIRECT_URI?: string;
      OIDC_PUBLIC_URL?: string;
    }) || {};
  const fromPlugin = pluginConfig.OIDC_POST_LOGOUT_REDIRECT_URI;
  if (typeof fromPlugin === 'string' && fromPlugin.trim()) {
    return fromPlugin.trim();
  }

  const publicUrl = String(
    pluginConfig.OIDC_PUBLIC_URL || strapi.config.get('server.url') || '',
  ).replace(/\/+$/, '');
  if (publicUrl) {
    return `${publicUrl}${PORTAL_LOGGED_OUT_PATH}`;
  }
  return PORTAL_LOGGED_OUT_PATH;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderPortalLoggedOutHtml(options: { loginUrl: string }): string {
  const loginUrl = escapeHtml(options.loginUrl);

  return `<!DOCTYPE html>
<html lang="zh-Hans">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>已退出登录 · 示例 CMS</title>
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
      background: #eafbe7;
      color: #328048;
      font-size: 28px;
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
      margin: 0 0 28px;
      font-size: 16px;
      line-height: 1.6;
      color: #4a4a6a;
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
    <div class="icon" aria-hidden="true">✓</div>
    <h1>您已安全退出</h1>
    <p class="lead">当前会话已结束。请点击下方按钮返回登录页，通过统一门户重新进入。</p>
    <div class="actions">
      <a class="btn btn-primary" href="${loginUrl}">重新登录</a>
    </div>
    <p class="brand">示例内容管理系统</p>
  </main>
</body>
</html>`;
}

export function registerPortalLoggedOutRoute(strapi: Core.Strapi) {
  const loginUrl = getAdminLoginUrl(strapi);

  strapi.server.routes([
    {
      method: 'GET',
      path: PORTAL_LOGGED_OUT_PATH,
      handler: (ctx) => {
        ctx.set('Content-Type', 'text/html; charset=utf-8');
        ctx.body = renderPortalLoggedOutHtml({ loginUrl });
      },
      config: { auth: false },
    },
  ]);

  strapi.log.info(`[portal-app-auth] Logged out page: ${getPortalLoggedOutUrl(strapi)}`);
}
