import type { Core } from '@strapi/strapi';

const config = ({ env }: Core.Config.Shared.ConfigParams) => {
  const r2PublicUrl = env('R2_PUBLIC_URL', '');
  const corsOrigins = env.array('CORS_ORIGINS', [
    // 3001 = web（Next.js SSR，服务端取数不走 CORS，此处为语义保险）
    'http://localhost:3001',
    'http://127.0.0.1:3001',
    // 3002 = 后台既有前端（保留）
    'http://localhost:3002',
    'http://127.0.0.1:3002',
  ]);
  const mediaSrc = ["'self'", 'data:', 'blob:', 'https:'];
  if (r2PublicUrl) {
    mediaSrc.push(r2PublicUrl);
  }

  return [
    'strapi::logger',
    'strapi::errors',
    {
      name: 'strapi::security',
      config: {
        contentSecurityPolicy: {
          useDefaults: true,
          directives: {
            'img-src': mediaSrc,
            'media-src': mediaSrc,
          },
        },
      },
    },
    {
      name: 'strapi::cors',
      config: {
        origin: corsOrigins,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'],
        headers: ['Content-Type', 'Authorization', 'Origin', 'Accept'],
      },
    },
    'strapi::poweredBy',
    'strapi::query',
    'global::logto-webhook-raw-body',
    'strapi::body',
    'strapi::session',
    'strapi::favicon',
    'strapi::public',
  ];
};

export default config;
