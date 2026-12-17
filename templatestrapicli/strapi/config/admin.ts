import type { Core } from '@strapi/strapi';

/**
 * Strapi 5.49 静态预览配置（07 号工单，语法以
 * @strapi/content-manager server/preview/services/preview-config.js 与
 * @strapi/types PreviewConfig 定义为准）：
 * - enabled + config.handler：EditView 侧栏出现「Open preview」，preview 页
 *   iframe 加载 handler 返回的 URL（handler 只收 uid + { documentId, locale, status }）
 * - config.allowedOrigins：注入 CSP frame-src，允许 admin preview iframe
 *   嵌入前台 origin（缺了 iframe 会被浏览器拦）
 * - handler 生成 web 侧 /api/preview 入口 URL：不在此查库解析 slug——
 *   路径映射（type+slug+site → 前台路由）集中在 web 侧与取数层同仓维护；
 *   documentId 比 slug 稳定（草稿里改 slug 也能正确重定向）
 * - site-config 单例无独立前台路由（保存即生效、no-store 实时取），
 *   返回 null → 204 → 侧栏不显示预览入口
 * - PREVIEW_SECRET 从 env 读（.env 入库为内网先例，dev 值与 web 侧同值；
 *   生产环境必须注入强随机值并覆盖）
 */
const PREVIEWABLE_TYPES: Record<string, string> = {
  'api::page.page': 'page',
  'api::landing-page.landing-page': 'landing-page',
  'api::news-item.news-item': 'news-item',
};

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Admin => ({
  auth: {
    secret: env('ADMIN_JWT_SECRET'),
  },
  apiToken: {
    salt: env('API_TOKEN_SALT'),
  },
  transfer: {
    token: {
      salt: env('TRANSFER_TOKEN_SALT'),
    },
  },
  secrets: {
    encryptionKey: env('ENCRYPTION_KEY'),
  },
  flags: {
    nps: env.bool('FLAG_NPS', true),
    promoteEE: env.bool('FLAG_PROMOTE_EE', true),
    docLinks: env.bool('FLAG_DOC_LINKS', true),
  },
  preview: {
    enabled: true,
    config: {
      allowedOrigins: [env('FRONTEND_URL', 'http://localhost:3001')],
      handler: (uid, params) => {
        const type = PREVIEWABLE_TYPES[uid];
        if (!type || !params.documentId) return null;
        const url = new URL(`${env('FRONTEND_URL', 'http://localhost:3001')}/api/preview`);
        url.searchParams.set('secret', env('PREVIEW_SECRET', 'dev-preview-secret'));
        url.searchParams.set('type', type);
        url.searchParams.set('documentId', params.documentId);
        if (params.locale) url.searchParams.set('locale', params.locale);
        if (params.status) url.searchParams.set('status', params.status);
        return url.toString();
      },
    },
  },
});

export default config;
