# 11 · 方案与执行计划 · 工程可行性核实（工程师寇豆码）

2026-12-17 ｜ 角色：工程师 ｜ 评审对象：`docs/aiagent-platform.md`（方案）+ `docs/plan.md`（计划）｜ 被核实代码库：`templatestrapicli/`（Next 15.5 + Strapi 5.49.0）、旧站 `public/`

> 核实方式：只读（ls / 计数 / Grep / Read）。未执行安装、构建、启动服务；未读取 `.env*`、`.git/config`、credentials。凡无直接代码证据的结论均标注「推断」。

---

## ① 总体结论

**有条件通过。** 脚手架确实具备方案所述的大部分底座能力（Next 15 App Router、10 区块注册表、Page + Dynamic Zone、双站 skin、draft 预览、tag 失效的按需再生、Docker Compose 四服务编排），但计划有 **3 处断言与代码不符、1 处 CSP 与 Next 15 及脚手架硬冲突、1 个计划未覆盖的发布锁真洞（无草稿态内容类型 + 自定义 publish REST 路由）**，且 A1-3 / A2-1 / A3-1 / CI 基础设施在脚手架内**几乎为零**，需在计划中补任务与排期。

---

## ② 「现状事实」逐条核实表

| # | 方案/计划断言 | 结论 | 证据 |
|---|---|---|---|
| 1 | Next.js 15 App Router 前台 | 属实 | `templatestrapicli/web/package.json` `"next": "^15.5.4"`；路由全部在 `web/src/app/**/page.tsx`，`layout.tsx` 为根布局 |
| 2 | ISR | 部分属实 | 取数统一 `cache: 'force-cache'` + `next.tags ['strapi']`（`web/src/lib/strapi.ts:53`），全仓**无** `export const revalidate` / `generateStaticParams` / `unstable_cache`（Grep 为空）。是「tag 失效的按需再生」（ADR-0003 同名），不是时间片 ISR；`[slug]` 动态段无预渲染 |
| 3 | on-demand revalidate | 属实 | `web/src/app/api/revalidate/route.ts:36-58` `revalidateTag('strapi')`；Strapi 侧 webhook 在 `strapi/src/bootstrap/site-bootstrap.js:111-149` 幂等注册 |
| 4 | draft 预览 | 属实 | `web/src/app/api/preview/route.ts`（secret 校验 → draftMode → 307）；`strapi/config/admin.ts` `preview.config.handler`；`lib/preview.ts` 双闸（`PREVIEW_SECRET` + `STRAPI_PREVIEW_TOKEN`） |
| 5 | sitemap / JSON-LD | 属实 | `web/src/app/sitemap.ts`、`robots.ts`；`lib/seo.ts` `buildHomeJsonLd` / `jsonLdScript`，首页、`huaqiao/page.tsx`、`news/[slug]/page.tsx` 各注入一段 `<script type="application/ld+json">` |
| 6 | Strapi 5 | 属实 | `strapi/package.json` `"@strapi/strapi": "5.49.0"`；patch 文件名 `@strapi+content-manager+5.49.0.patch` |
| 7 | OIDC/Logto 登录，默认关闭 | 属实 | `strapi/config/plugins.ts` `'strapi-plugin-oidc'.enabled: env.bool('OIDC_ENABLED', false)`；`src/bootstrap/portal-application-auth.ts` 默认 `PORTAL_APP_AUTH_ENABLED` 未开；`src/server/portal-auth/*` 约 10 个文件 + 57 用例 |
| 8 | 10 区块 SectionRenderer 注册表 | 属实 | `web/src/components/SectionRenderer.tsx:23-34` 恰 10 个键，名单与方案一致；`strapi/src/components/sections/` 10 个 json |
| 9 | Page 集合 + Dynamic Zone 拼页 | 属实 | `strapi/src/api/page/content-types/page/schema.json` `sections: dynamiczone` 含同 10 个组件；`landing-page` 同样复用 |
| 10 | 双站 skin 体系 | 属实 | `layout.tsx:17` `data-skin="main"`；`HqChrome.tsx` 挂 `data-skin="gov"`；`globals.css` 中 `data-skin` 出现 156 处 |
| 11 | 内容种子 | 属实 | `content-seed/content/` 5 个 json（home/huaqiao/insights/news/whitepaper，共 933 行）+ `media/` 5 个占位件 + `scripts/import.mjs` |
| 12 | Docker Compose 部署 | 属实 | `deploy/docker-compose.yml` nginx / next / strapi / mysql 四服务；`deploy/web.Dockerfile` 三段 standalone；`deploy/nginx/templates/example.conf.template` |
| 13 | Agent 工作流约定（issue-tracker / triage / ADR / domain docs） | 属实（但为「约定文档」而非工具） | `CLAUDE.md`、`docs/agents/{issue-tracker,triage-labels,domain}.md`、`docs/adr/` 4 篇。注意 `issue-tracker.md` 指向的 `.scratch/` 目录在仓内不存在（README 第二节说明工单已随净化删除） |
| 14 | 「10 section + 9 element + 9 shared」 | **部分属实**：shared 为 **8** 个 | `ls strapi/src/components/shared` → badge / contact-email / footer-link / kv-row / meta-row / seo / stat-item / term-item = 8；`strapi/README.md` 亦写 `shared/* 8` |
| 15 | 「6 CT + 27 组件」 | 属实 | `strapi/src/api/` 6 个目录；10 + 9 + 8 = 27 |
| 16 | 「`split-media` 的 `rightPanel.kind` 有 6 种」 | **不属实**（代码为 8 种） | `split-media.json` `rightPanel → elements.media-panel`；`elements/media-panel.json:8-20` `kind` enum = image / imageCard / carousel / showcase / govCard / eventCard / screen / cover = **8**。「6 种」实为 `docs/design/strapi-schema.md` hero 行的旧口径（imageCard/govCard/showcase/screen/cover/none），该文档已与 schema 脱节（见 ⑥-1） |
| 17 | 「`card-grid` 的 `theme` 有 default/tint/navy」 | 属实 | `sections/card-grid.json:21` `enum: ["default","tint","navy"]` |
| 18 | 「全仓无 CONTEXT.md」 | 属实 | `find . -name CONTEXT.md`（排除 node_modules）为空；`domain.md` 本身是通用技能说明，引用的 CONTEXT.md 不存在 |

---

## ③ 发布锁相关代码事实（对应方案 5.1）

### 3.1 前台取数的四条通道

| 通道 | 触发条件 | 鉴权 | 参数 | 代码位置 |
|---|---|---|---|---|
| 发布态（默认） | 所有访客路径 + **构建期** + revalidate 后再取 | **无**（匿名，走 Strapi public 角色） | 无 `status` / 无 `publicationState` 参数，依赖 Strapi REST 默认只回已发布 | `lib/strapi.ts:43-54 fetchInit(false)`；`getPage:135`、`getLandingPage:169`、`getNews:341` |
| 草稿态 | 仅 `draftMode()` cookie 在场 | `Authorization: Bearer <STRAPI_PREVIEW_TOKEN>`（bootstrap 创建的 `preview-reader` **read-only** token，dev 落 `strapi/.preview-token`） | 显式 `status=draft` | `lib/strapi.ts:44-52`、`lib/preview.ts:32-43`、`isPreviewMode:51-58` |
| 预览入口 | Strapi 后台「Open preview」→ `/api/preview?secret&type&documentId` | `PREVIEW_SECRET` 比对 + 上述只读 token | `status=draft|published` | `app/api/preview/route.ts:43-88` |
| 站点配置 / 洞察 | 每次请求 `no-store` | 匿名 | 无 | `getSiteConfigMain:196-198`、`getSiteConfigHq:217-219`、`getInsightEntries:361-363` |

### 3.2 revalidate 接口鉴权

`app/api/revalidate/route.ts:37-41`：`Authorization === 'Bearer ' + REVALIDATE_TOKEN`（dev 默认值 `dev-webhook-shared-token`，生产由 `deploy/.env` 的 `WEBHOOK_TOKEN` 注入，compose 第 `REVALIDATE_TOKEN: ${WEBHOOK_TOKEN:?}` 行）。失败 401；`entry.update/create` 仅对 `INSTANT_UIDS = {api::news-item.news-item}` 生效，其余跳过。**该接口只做缓存失效，不触发构建**——方案里的「`ai-ops` 仅 build trigger」在脚手架中对应的就是这个 Bearer，而非任何 build 命令。

### 3.3 对 5.1 的逐条判定

| 5.1 断言 | 代码事实 | 判定 |
|---|---|---|
| 「构建进程拉数据显式 `?publicationState=live`」 | 代码**没有**显式参数，靠匿名 + REST 默认行为；且 Strapi 5 的参数是 `status=published`（`publicationState` 是 v4 写法，推断：v5 仍兼容但已弃用） | **需修订**：改为「显式 `status=published`」并补单测；现状只是「事实上安全」而非「显式安全」 |
| 「代码里不存在读草稿分支」 | **存在**草稿分支（`DraftOptions.draft`，三处取数 + 预览路由）。它由 `draftMode()` 门控，构建期无请求上下文时 `isPreviewMode()` 走 catch 返回 false | **表述有误**：应改为「草稿分支必须且只能由 draftMode cookie 触达；CI 校验非 draftMode 路径不得带 `status=draft` / Authorization 头」 |
| 「build 拉取含 draft 则 draft 上线」 | 构建期与 ISR 再生均匿名取数，无 token、无 status 参数 → 拿不到 draft；draftMode 响应不进 Full Route Cache（推断，Next 语义） | **该路径在脚手架中被结构性堵住** |

### 3.4 计划未覆盖的两个真实洞（高严重度）

1. **无草稿态内容类型「保存即上线」**：`insight-entry`、`site-config-main`、`site-config-hq` 均为 `"draftAndPublish": false`（schema.json 第 11 行）。任何持写权限 token 的调用方（未来的 `ai-writer`）对 insight-entry 做 POST/PUT 即刻对匿名可见，webhook `entry.update` 还会立刻触发 revalidate。**这是与「draft + build」等价的绕过路径**。A1-2 建模 listings / inquiries 时必须 `draftAndPublish: true`，且不得为它们添加 publish 路由；现有 `insight-entry` 需决定是否也纳入人审。
2. **自定义 publish REST 路由**：`strapi/src/api/{page,news-item,landing-page}/routes/*.js` 各暴露 `POST /api/<plural>/:documentId/publish`，控制器注释明示「full-access token 可调，匿名不可」（`controllers/page.js`）。`content-seed/scripts/import.mjs:134/143` 正是靠它发布。含义：
   - `ai-writer` 若拿 **full-access** token = 直接可发布；必须是 **custom** token 且不勾选 `api::<ct>.<ct>.publish`；
   - 「任何 API token 均无 publish 权限」与「生产用 seed 脚本导入」互斥——seed 脚本需要一个带 publish 的 token。需在计划里写明：生产初始化改走 Strapi transfer，或临时 token 用完即吊销；
   - bootstrap（`site-bootstrap.js:160-171`）只给 public 角色加 find/findOne，未显式删除其他权限；若后台误给 public 勾「All」，publish 将匿名可调。建议 bootstrap 幂等 **回收** public 角色的非只读权限。

### 3.5 附带发现（低严重度，代码与注释不一致）

- `revalidate/route.ts:15-17` 与 `site-bootstrap.js:107-110` 注释称 news-item 为 `draftAndPublish:false`，实际 schema 为 `true`（`lib/strapi.ts:311` 注释正确）。功能上只是多一次无害失效，但会误导后续 Agent 按错误前提改代码——正是 A0-1 要解决的问题。

---

## ④ CSP 可行性结论（T1.4）

**结论：T1.4 的 CSP 原样套在 Next 15 前台上不可用，需重写；且 T1.4 与 T1.3 / §八 的 /wall 互斥。**

| 指令 | 脚手架事实 | 影响 |
|---|---|---|
| `script-src 'self'`（无 nonce / hash / unsafe-inline） | 页面含内联 `<script type="application/ld+json">`（`app/page.tsx:53-56` 等 3 处）；Next 15 App Router 以内联 `<script>self.__next_f.push(...)</script>` 流式注入 RSC 载荷并完成 hydration（推断，框架已知行为，未构建验证） | **推断（高置信）：hydration 被拦**，`Carousel` / `PreviewBar` 两个 client 组件失去交互。JSON-LD 为非 JS MIME 的 data block，主流浏览器不按 script-src 处理（推断，需实测）。修法：经 `middleware.ts` 注入 nonce（仓内目前无 middleware；nonce 会使页面转为动态渲染，推断）或对 `script-src` 放行 `'unsafe-inline'`（弱化） |
| `style-src 'self'` | `Grep "style={"` 为空；`globals.css` 无 `url()` / `@import`，字体为系统字体栈 | 无冲突 |
| `img-src 'self' data:` | 10 处 `<img src={strapiMediaUrl(...)}>`；`strapiMediaUrl` 把相对路径拼成 `${STRAPI_URL}/uploads/...`，而 `STRAPI_URL` = **admin 子域**（`deploy/.env.example` 中 `PUBLIC_URL` 与 `STRAPI_URL` 同值；compose 注释「ISR 请求期 fetch 走 STRAPI_URL=公网 admin 域」） | **跨源图片被拦**。nginx 已有主域 `/uploads/` 同源反代（模板 `location ^~ /uploads/`），但前台未使用它。修法：`strapiMediaUrl` 对 `<img>` 返回相对路径（og:image 继续绝对，S 级改动）或 img-src 追加 admin 域 |
| `connect-src 'none'` | 当前 client 组件无 `fetch`（`Carousel` 仅 `matchMedia`，`PreviewBar` 为 `<a>` 跳转）；`next/link` 仅 `not-found.tsx` 使用，导航全为 `<a>` | **对现有脚手架无冲突**；但与 T1.3（GA4 → `googletagmanager.com` / `google-analytics.com`，Formspree 跨域 POST）及方案 §八「/wall 客户端轮询」**直接互斥**。若后续引入 `<Link>`，App Router 客户端路由依赖同源 `fetch`（推断，高置信），至少需 `connect-src 'self'` |
| `frame-ancestors 'none'` + `X-Frame-Options: DENY` | `strapi/config/admin.ts` `preview.allowedOrigins: [FRONTEND_URL]`，后台 Edit View 以 iframe 加载前台预览 | **Strapi 后台「Open preview」功能被拦**。需改为 `frame-ancestors https://<ADMIN_DOMAIN>`，或明确放弃 iframe 预览改新窗口 |
| `form-action 'none'` | 脚手架无表单（`formUrl` 为 `#` 占位，按钮为外链） | 与 T1.3「托管表单」互斥（Formspree 为跨域 POST） |
| `base-uri 'none'`、`default-src 'none'` | 无冲突 | — |

**建议**：T1.4 改为「CSP 基线 + 分阶段放宽清单」：先定义最小集（含 nonce 或等价方案、`img-src` 同源化、`frame-ancestors` 白名单），再按 T1.3 / wall 的需求逐项追加域名；验收从「curl -I 逐头核验」增加「浏览器 console 零 CSP 违例 + hydration 成功 + 后台预览 iframe 可用」。

---

## ⑤ 任务可行性与工作量

档位：S ≤0.5 天 / M 1-2 天 / L 3-5 天 / XL >5 天 / TBM 需先时间盒评估。

### 线① 业务红线

| 任务 | 现状 | 判定 | 档位 | 依据 / 备注 |
|---|---|---|---|---|
| T1.1 实体与信任信息 | `site-config-main` 已有 `companyName` / `icpBeian` / `contactEmails` / `footerLinks`（`schema.json`），**缺**注册地/办公地、电话/会议预约、团队/顾问、LinkedIn 字段；页脚由 `MainChrome.tsx` 渲染 | 需改造 | **S~M** | schema 加 1 个 repeatable 组件 + 4 个标量，`MainChrome` 页脚与 company 页渲染，`field-descriptions.js` 补中文说明；`tests/main-chrome.test.tsx` 同步 |
| T1.2 商机墙真实性 | 脚手架**无** listings / wall 任何实现；无「声明横幅」「水印」组件 | 需从零新建（依赖 A1-2） | **M**（不含 wall 本体） | 建议做成 `elements.notice` 或 `signal-band` 变体 + listing 条目 `isExample` 布尔字段；审核 SLA 公示为静态 Page。计划把它列为「与技术栈无关」不准确——它依赖 A1-2 的 CT |
| T1.3 转化通道 | 联系方式只有 `contact-email` → mailto（`shared/contact-email.json` description）；无表单、无 GA4、无复制按钮 | 需从零新建 | **M** | Formspree 需 Next 侧 API route 代理或直接跨域 POST（CSP 冲突见 ④）；GA4 若用 `next/script` 需 `strategy`；复制按钮为新 client 组件 |
| T1.4 安全头 + CSP | nginx 模板**无任何** `add_header` 安全头（仅 `server_tokens off`）；旧站 `nginx.conf.example` 同样无安全头 | 表述有误需修订 | **M**（含重写与实测） | 见 ④；需补 middleware（若用 nonce）与真实浏览器验证 |
| T1.5 代码缺陷回归 | 旧站 3 个 Bug 位于 `public/app.js:87-97、203`；脚手架 `Carousel.tsx` **无方向键处理、无滚动逻辑、无 wall**，旧 Bug 随旧代码自然消失；但新 `Carousel` 仅指示点可点，**没有键盘左右切换**（a11y 比旧站倒退，旧站至少有方向键） | 表述有误需修订 | **S** | 改为「新实现的轮播 / 列表必须满足：键盘可切换与离开、非整屏不空白、无定时跳滚」并写 vitest 用例；`Object.hasOwn` 白屏同理自然消失（脚手架 TS 目标由 Next 管理，未单独核实 browserslist） |

### 线② 平台重建

| 任务 | 现状 | 判定 | 档位 | 依据 / 备注 |
|---|---|---|---|---|
| A0-1 契约生成脚本 | 27 个组件 json + 6 个 CT json，结构规整：`attributes.*.{type, component, repeatable, min, max, required, default, enum}`；枚举 18 个 description / 23 default / 21 required / 4 max / 1 min；`info.description` 可作用法说明 | 需从零新建（脚手架有现成参照：`tests/sections-populate.test.ts` 已按 schema 遍历 populate） | **S~M** | 字段树与枚举可直接生成。「取值约束 / 用法示例」中 min/max/required 有，用法示例需从 `content-seed/content/*.json` 反查（同一 `__component` 在 seed 里的实例）或留空；CT 的 dynamiczone 需展开。**必须以 json 为源**，`docs/design/strapi-schema.md` 已过期（写 8 区块 / 5 元素，与 json 不符） |
| A0-2 硬规则 | `CLAUDE.md` 15 行，`docs/agents/domain.md` 为通用技能说明 | 需改造 | **S** | 在 `CLAUDE.md` 加「先读 component-catalog.md」规则即可；`domain.md` 更适合加「CONTEXT.md → component-catalog.md」指针 |
| A1-1 业务净化改造 | 占位串分布：`示例站点` 12 文件、`示例子站` 6、`example.com` 10、`Example Site` 2、`huaqiao` 15（含路由目录、`HqChrome`、`strapi.ts` 的 `getHq*`、sitemap、preview、nav、seed）；`globals.css` 3599 行含 156 处 `data-skin`；`strapi/src/admin/app.tsx` 含 `示例站` / `Example Admin`；`field-descriptions.js` 含 huaqiao | 需改造（量取决于是否保留双站） | **M**（单站，整体删 hq）/ **L**（保留双站并改名） | README 第四节给出 7 个改造点，可执行。**决策点**：Token Ocean 是否需要 gov 皮肤子站？不需要则删 `/huaqiao` 路由、`HqChrome`、`site-config-hq`、gov CSS 段与 `tests/gov-pages.test.tsx`，改造面缩 40%（推断） |
| A1-2 内容建模 | 已有 `news-item`（draft/publish 开）、`insight-entry`（**关**）、`landing-page`；**无** listings / inquiries；Strapi CE 无字段级 REST 过滤 | 需从零新建（CT + 路由） | **M~L** | 新建 2 个 CT（`draftAndPublish:true`、不加 publish 路由）；`private` 字段不下发需 lifecycle `sanitizeOutput` 或自定义 controller（CE 无内置）；inquiries 的**提交端点**（匿名 POST + 防垃圾）计划未列（见 ⑥）；bootstrap 的 public 权限清单需增 listings.find |
| A1-3 RBAC + 登录 + webhook | webhook ✅、登录 ✅（密码 + OIDC/Logto）；**RBAC 三角色不存在**：Grep `ai-writer|ai-ops|RBAC` 为空。`sync-editor-field-permissions.ts` 只对内置 `strapi-editor` / `strapi-author` 补字段级权限，不创建角色；admin 角色映射仅有 `portal-app-roles.ts` 的 `editor → ['Editor']`、`super admin → ['Super Admin']`；**无 2FA 代码**（Grep `2FA|totp|mfa` 为空） | 需从零新建 | **M**（不含 2FA） | 落地方式：Strapi 5 admin RBAC 可建自定义角色（推断，CE 支持自定义角色与权限勾选）：`Editor` 用内置（含 `content-manager.explorer.publish`）；`ai-writer` 实际是 **API token（custom）+ 后台只读角色**，不是后台角色——它的「写」走 REST，须确保不勾 `publish`；`ai-ops` = 持 `WEBHOOK_TOKEN`（只失效缓存），无需后台账号。**2FA**：Strapi CE 无内置，只能靠 Logto 侧 MFA（推断：Logto 支持 MFA）→ 须写明「SSO 启用是 2FA 的前提」，与阶段 B「SSO 后期再做」冲突 |
| A2-1 MCP 工具层 | 全仓 Grep `mcp|modelcontextprotocol|openai|anthropic|llm` 为空 | 需从零新建 | **L** 或 TBM | 可复用：Strapi REST + 上述 token 模型、`component-catalog.md`（A0-1）。`list_components` 直接读 catalog 即可；「写草稿」= REST POST/PUT；「审供需」= 读 listings + 规则输出。建议先做 3 个只读工具 + 1 个写草稿工具的时间盒 |
| A2-2 运营后台拖拽 | 已有：Dynamic Zone + admin Content Manager | 已有可直接用 | **S** | 只需给运营角色配 Content Manager 权限；`sync-editor-field-permissions.ts` 会在新字段后自动补齐 |
| A3-1 构建 + 原子发布 + 秒级回滚 | 现状：CI 构建镜像 → ECS `compose up --no-build`；web 回滚 = 换镜像 tag 重启（分钟级，`next_cache` 命名卷会跨版本保留 ISR 缓存）；Strapi 为 rsync 代码卷 + 容器内 `npm ci`，回滚靠手工 rsync；**仓内无任何 CI 配置** | 需从零新建 | **L** | 「秒级回滚」需改为「分钟级、双镜像 tag 保留 N 版」；另需在回滚流程里加 `revalidateTag` 或清 `next_cache`，否则旧页面继续命中缓存（推断） |
| A3-2 发布锁渗透自测 | 无现成脚本；可基于 `tests/revalidate.test.ts` / `preview-mode.test.ts` 的 vitest + fetch stub 写 | 需从零新建 | **M** | 验收改为三条：① custom token 调 `/api/pages/:id/publish` → 403；② custom token 写 draft → `/api/revalidate` → 匿名 `GET /api/pages?filters[slug]=…` 不含 draft 字段；③ **对 `draftAndPublish:false` 类型做同样断言**（现状会失败，见 ③-3.4） |

---

## ⑥ 计划遗漏的工程任务（均有代码/配置依据）

1. **schema 文档与代码脱节的修复**：`docs/design/strapi-schema.md` 写 8 区块 / 5 元素、`hero.rightPanel.kind` 6 种、`split-media` 5 种，与 json（10 / 9 / 8）不符；方案第三节已把 doc 的「6 种」当作事实引用。A0-1 产出后应把该文档降级为「历史设计」或加「以 catalog 为准」声明。**S**
2. **无草稿态内容类型的发布锁覆盖**（③-3.4-1）：把 `insight-entry` 改为 `draftAndPublish:true`（数据迁移：现有条目需一次性 publish）或在 A3-2 增加断言。**S~M**
3. **API token 策略与生产初始化路径**（③-3.4-2）：明确 `ai-writer` = custom token 且不勾 publish；生产 seed 改 transfer 或临时 token 吊销流程；bootstrap 增加「回收 public 角色非只读权限」。**S**
4. **CI 基础设施**：仓内无 `.github/` / `.gitlab-ci*`；方案四节的 visual diff、CI 强模型审查、5.1 的「CI lint 校验」全部以此为前提。最小集：install → `vitest` → `tsc --noEmit` → `next build`（需 Strapi 可达或走 `fetchOrNull` 容错）→ 预览部署。**L**；visual diff（Playwright 多视口截图 + 基线管理 + 仅展示变化区域）另计 **L~XL**
5. **inquiries 匿名提交端点 + 防垃圾**：脚手架所有 REST 均为只读公开，写入口只有后台；A1-2 的 inquiries 必然需要一个匿名可达的 POST 路由，需限流、蜜罐/验证码、字段白名单、PII 落库不出日志。**M**
6. **`ai_audit_log` 表**（方案六-2）：Strapi 5 无 AI 审计表；需新 CT 或原生表 + Agent 侧写入封装；`aiGenerated` 标记 + 一键还原需内容版本存储（Strapi 5 CE 无内建版本历史，推断：仅 EE 有）。**M**（表）+ **TBM**（版本还原）
7. **hash → path 迁移**：旧站为 hash 路由（`public/app.js:277` `location.hash.slice(1)`、`:308 hashchange`，形如 `/#home/<id>`）。fragment 不会到达服务器，nginx `map $uri` 无法 301。需在 `layout.tsx` 注入一段极小的 hash 重定向脚本（与 CSP nonce 方案一并处理）或接受旧链接落首页。**S**，但须与 T1.4 协调
8. **通知渠道**（新供需提交 → 审核人）：计划只有 webhook → revalidate，无邮件/IM 通知；审核 SLA（T1.2）要成立必须有人被通知。**S~M**（取决于是否已有 SMTP/IM 出口——未核实）
9. **部署拓扑决策：admin 域名与公网暴露**：compose 把 Strapi 整体（admin + API）反代到 `ADMIN_DOMAIN`，og:image 与前台 `<img>` 都指向它。T1.4 的 `frame-ancestors` / `img-src` 与 A3-2 的「API 不公网可达」都依赖这个决策（建议：`/admin` 仅 VPN/IP 白名单，`/api` 与 `/uploads` 公网）。nginx 模板需拆 location。**S~M**
10. **Strapi 回滚与备份恢复演练**：`deploy/backup/` 只有 mysqldump + uploads 归档推 OBS，无恢复脚本与演练记录；A3-1「人审卡点」前必须有恢复路径。**S**
11. **预览 token 文件回退的 dev/prod 差异**：`lib/preview.ts:21` 在 dev 读 `../strapi/.preview-token`；生产靠 env。镜像构建上下文 `web/` 不含 strapi，构建期若误配 `STRAPI_PREVIEW_TOKEN` 不会出错但也不会触发（draft 分支需 cookie），属可控；仅提示 CI 校验时不要把该文件当必需。**无工作量，记录即可**

---

## ⑦ 给主理人的修订建议（按优先级）

1. **发布锁章节重写**（方案 5 / 5.1 / 六-1，计划 A1-3、A3-2）：
   - 参数改为 Strapi 5 语法「显式 `status=published`」；「不存在读草稿分支」改为「草稿分支仅 draftMode cookie 触达」；
   - 增加两条：所有内容 CT 必须 `draftAndPublish:true`（现 `insight-entry` 不满足）；`ai-writer` 必须是 **custom** API token 且不勾 `publish`（脚手架存在自定义 publish REST 路由，full-access token 可发布）；
   - A3-2 验收补「custom token 直调 `/api/pages/:id/publish` → 403」与「对无草稿态类型断言」。
2. **2FA 与 SSO 的依赖关系写清**：Strapi CE 无 2FA，`Editor + 2FA` 只能在启用 OIDC/Logto（含其 MFA）后成立；要么把 SSO 提前到 A1-3，要么把 2FA 改为「后台账号强密码 + 仅内网可达」。
3. **T1.4 CSP 重写**并与 T1.3 / wall 对齐：nonce 方案（需新增 `middleware.ts`）、`<img>` 同源化、`frame-ancestors` 白名单、`connect-src` 分阶段放行；验收加浏览器实测。
4. **T1.5 改为对新实现的 a11y 验收**（旧 Bug 随旧代码消失；新 `Carousel` 缺键盘切换）。
5. **T1.2 标注依赖 A1-2**，不再标「与技术栈无关」。
6. **修正数字**：shared 组件 8 个（非 9）；`split-media.rightPanel.kind` 8 种（非 6）；并注明「以 `strapi/src/components/**/*.json` 为准，`strapi-schema.md` 已过期」。
7. **新增任务**：⑥-2 / 3 / 4（CI 最小集）/ 5 / 6 / 7 / 9，其中 CI 与 inquiries 提交端点是 A3 前的硬前提。
8. **A1-1 先做决策**：是否保留双站 / gov 皮肤。单站可删 `/huaqiao` 体系，改造量从 L 降到 M。
9. **A3-1 措辞**：「秒级回滚」改为「分钟级、保留 N 版镜像 tag」，并补回滚后缓存处理。

---

### 附：核实边界

- 未构建、未启动，因此 ④ 中 Next 内联脚本与 JSON-LD 的 CSP 行为、nonce 对静态渲染的影响均为「推断（高置信）」，建议 A3 前用 Playwright 实测一次。
- 未核实 Logto MFA 能力、Strapi 5 CE 自定义角色是否可勾选 `explorer.publish`（均标注推断）。
- 未读取任何 `.env*`；环境变量名来自 `web/.env.example` 与 `deploy/.env.example` 的键名。
