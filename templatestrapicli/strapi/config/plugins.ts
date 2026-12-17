import type { Core } from '@strapi/strapi';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Plugin => {
  const migrationMode = env('MIGRATION_MODE', 'all');
  const isUploadEnabled = migrationMode !== 'entities';
  const uploadProvider = env('UPLOAD_PROVIDER', 'local');

  return {
    // 站点内容模型为 zh-Hans 单 locale；不配置时 Strapi 默认 en，
    // content API 的默认 locale 路由会偏移（web/seed 均不传 locale 参数）
    i18n: {
      config: {
        defaultLocale: 'zh-Hans',
      },
    },
    upload: {
      enabled: isUploadEnabled,
      config: {
        provider: uploadProvider === 'r2-webp' ? 'aws-s3' : 'local',
        sizeLimit: 100_000_000,
        providerOptions:
          uploadProvider === 'r2-webp'
            ? {
                baseUrl: env('R2_PUBLIC_URL', ''),
                rootPath: env('R2_FOLDER', 'uploads'),
                webpQuality: env.int('R2_WEBP_QUALITY', 82),
                s3Options: {
                  credentials: {
                    accessKeyId: env('R2_ACCESS_KEY_ID'),
                    secretAccessKey: env('R2_SECRET_ACCESS_KEY'),
                  },
                  region: env('R2_REGION', 'auto'),
                  endpoint: env('R2_ENDPOINT'),
                  forcePathStyle: true,
                  params: {
                    Bucket: env('R2_BUCKET'),
                    // R2 不支持 S3 ACL；显式禁用，避免 provider 默认 public-read 导致上传失败
                    ACL: undefined,
                  },
                },
              }
            : env('CDN_URL')
              ? { baseURL: env('CDN_URL') }
              : {},
        actionOptions: {
          upload: {},
          uploadStream: {},
          delete: {},
        },
      },
    },
    'strapi-plugin-oidc': {
      enabled: env.bool('OIDC_ENABLED', false),
      config: {
        OIDC_PUBLIC_URL: env('OIDC_PUBLIC_URL', env('PUBLIC_URL', 'http://localhost:1337')),
        OIDC_ISSUER: env('OIDC_ISSUER'),
        OIDC_CLIENT_ID: env('OIDC_CLIENT_ID'),
        OIDC_CLIENT_SECRET: env('OIDC_CLIENT_SECRET'),
        // Handbook: phone comes from Management API; token scope need not include email/phone
        OIDC_SCOPE: env('OIDC_SCOPE', 'openid profile'),
        OIDC_REQUIRE_EMAIL_VERIFIED: env.bool('OIDC_REQUIRE_EMAIL_VERIFIED', false),
        OIDC_ENFORCE: env.bool('OIDC_ENFORCE', true),
        OIDC_SSO_BUTTON_TEXT: env('OIDC_SSO_BUTTON_TEXT', '使用统一门户登录'),
        OIDC_SKIP_LOGIN_PAGE: env.bool('OIDC_SKIP_LOGIN_PAGE', false),
        // 须在 IdP（如 Logto）应用里登记同一 URL，否则勿配置（仅本地清 Cookie 登出）
        OIDC_POST_LOGOUT_REDIRECT_URI: env('OIDC_POST_LOGOUT_REDIRECT_URI', ''),
      },
    },
  };
};

export default config;
