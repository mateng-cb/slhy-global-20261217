import type { Core } from '@strapi/strapi';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Server => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  url: env('PUBLIC_URL', 'http://localhost:1337'),
  // Required behind the test Nginx HTTPS proxy so Koa honors X-Forwarded-* headers.
  proxy: env.bool('SERVER_PROXY', false),
  app: {
    keys: env.array('APP_KEYS'),
  },
  // 站点 webhook（next-revalidate）默认携带鉴权头；单个 webhook 可覆盖。
  // WEBHOOK_TOKEN 与 web 侧 REVALIDATE_TOKEN 共享同值
  webhooks: {
    defaultHeaders: {
      Authorization: `Bearer ${env('WEBHOOK_TOKEN', 'dev-webhook-shared-token')}`,
    },
  },
});

export default config;
