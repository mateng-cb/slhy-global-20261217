# Strapi 后端（脚手架模板）

「Strapi 动态区块 CMS + Next 前台」脚手架的后端半套：**Strapi 5.49 + TypeScript**，
含公司登录体系（OIDC 插件 + Logto portal-auth + admin 中文面板）与站点自动化
bootstrap。本目录随发行仓整体复用，前台在 `../web`，种子在 `../content-seed`。

## 快速启动（dev）

```bash
cp .env.example .env     # dev 默认值：sqlite + 密码登录，开箱即用
npm install              # postinstall 自动应用 patches/
npm run dev              # http://localhost:1337/admin
```

首次启动 `src/bootstrap/site-bootstrap.js` 自动完成（幂等）：

1. 确保 `zh-Hans` locale 与 default locale；
2. 创建 `seed-import` full-access API token → 项目根 `.seed-token`（供 `../content-seed`）；
3. 创建 `preview-reader` read-only API token → `.preview-token`（供 `../web` 草稿预览）；
4. 注册 `next-revalidate` webhook（entry/media 事件 → `$NEXT_URL/api/revalidate`，Bearer `$WEBHOOK_TOKEN`）；
5. public 角色开放前台只读权限。

> 空库首启的已知缝隙：providers bootstrap 先于用户 bootstrap 执行，首启会话内
> webhook 事件可能不送达，第二次启动起恢复正常。

## 内容模型（6 CT + 27 组件）

| 类型 | API UID | draft/publish | 说明 |
|---|---|---|---|
| Collection | `api::page.page` | 开 | 站点页面（DZ `sections` + `shared.seo` + i18n + 导航派生字段 + 自定义 publish 路由） |
| Collection | `api::news-item.news-item` | 开 | 新闻（REST `/api/news`；自定义 publish 路由） |
| Collection | `api::landing-page.landing-page` | 开 | 专题落地页（极简导航） |
| Collection | `api::insight-entry.insight-entry` | 关 | 洞察条目（保存即生效，link 直跳） |
| Single | `api::site-config-main` | — | 全局配置-主站（品牌/页脚/表单链接） |
| Single | `api::site-config-hq` | — | 全局配置-子站（gov 皮肤站） |

组件（category）：`sections/*` 10（hero、signal-band、card-grid、process-flow、
split-media、stat-strip、content-grid、cta-band、logo-wall、solution-list）+
`elements/*` 9 + `shared/*` 8，由 web 前端按 `__component` 名渲染；字段契约以
`../docs/design/strapi-schema.md` 为准（该文档为 web 仓视角，组件字段集以本仓
schema.json 为最终事实）。后台字段中文说明由
`src/bootstrap/field-descriptions.js` 启动时注入。

常用端点（匿名只读，i18n 默认 zh-Hans）：

```text
GET /api/pages?filters[slug]=home&populate=sections.*,seo
GET /api/news?sort=publishedAt:desc&populate=cover
GET /api/site-config-main?populate=*
```

## 公司登录体系（默认关闭）

dev 默认标准邮箱密码登录。启用 SSO 三步：

1. Logto 建 OIDC 应用 + Management API 权限，登记回调
   `https://<PUBLIC_URL>/strapi-plugin-oidc/oidc/callback`；
2. `.env` 配齐 `LOGTO_ENDPOINT/MANAGEMENT_CLIENT_ID/MANAGEMENT_CLIENT_SECRET` +
   `OIDC_CLIENT_ID/OIDC_CLIENT_SECRET`，置 `PORTAL_APP_AUTH_ENABLED=true`；
3. （可选）`LOGTO_WEBHOOK_SIGNING_KEY` 开启目录同步（用户停用/删除自动联动
   本地 admin 账号）。

角色映射（Logto customData `app_roles` → Strapi 角色）走 `PORTAL_APP_ROLE_MAP`；
`OIDC_ENFORCE=true` 时邮箱密码入口不可用。细节见 `src/server/portal-auth/`
（单测 `npm run test:portal-auth`）。

## 数据库

`.env` 的 `DATABASE_*` 决定客户端：dev 默认 sqlite（`.tmp/data.db`），生产 mysql
（部署编排见 `../deploy/`）。**绝不复用曾承载其他模型的库**（旧表与组件表冲突）。

## 测试与构建

```bash
npm run test:portal-auth   # portal-auth 57 用例（tsx --test）
npm run build              # admin 构建产物 dist/
```

## 与兄弟目录的契约

- `../content-seed`：`npm run seed` 读本目录 `.seed-token` 幂等导入；
- `../web`：`REVALIDATE_TOKEN` 与本仓 `WEBHOOK_TOKEN` 同值、`PREVIEW_SECRET` 同值、
  草稿预览读 `.preview-token`（或 `STRAPI_PREVIEW_TOKEN` env）；
- schema 变更后：web 取数 populate 必须同步（未知 populate 键会导致整查询 400），
  契约守护见 `../web/tests/sections-populate.test.ts`。
