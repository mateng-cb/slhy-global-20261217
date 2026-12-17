# CMS 脚手架模板（Next 15 + Strapi 5）

从 `template` 分支复用的动态区块 CMS 脚手架：Next.js 15 App Router 前台
（force-cache + tag 失效的 ISR、draft 预览、双站枚举、gov 皮肤体系）+
Strapi 5 后端（含公司登录体系，默认关闭）+ 幂等内容种子 +
单机 Docker Compose 部署。
分支内容已做**业务净化**：全部文案/图片/域名/品牌串均为占位示例，
站名统一为「示例站点 / 示例子站」，域名统一 `example.com`。

- `web/`——Next 前台（10 区块 SectionRenderer 注册表、main/hq 双站、landing 专题页、洞察/新闻列表页）
- `strapi/`——Strapi 5.49 后端（6 CT + 27 组件内置、bootstrap 启动自动化、OIDC + Logto 登录体系默认关闭）
- `content-seed/`——示例种子 JSON（`content/`）+ 占位媒体（`media/`）+ 幂等导入脚本（`scripts/import.mjs`）
- `docs/`——schema 设计（`design/strapi-schema.md`）、ADR、研究记录
- `deploy/`——nginx + next + strapi + mysql 四服务 compose（example 域名占位）
- 根 `CLAUDE.md` / `docs/agents/`——agent 工作流约定（工单目录、triage 标签、domain docs）

---

## 一、复用步骤（冷启动）

### 0. 取代码

```bash
git clone http://192.168.3.106:8881/suanlihaiyang/templatestrapicli.git my-project   # 发行仓（净历史）
git worktree add ../my-project template       # 或：在源仓内挂 template 分支 worktree 复用
```

发行仓 = 本分支终态的**孤儿化快照**（单提交，不带源仓业务历史），新项目直接
clone 即用。源仓 `template` 分支持续维护（main 通用修复 cherry-pick 同步），
更新后重新孤儿化推送覆盖发行仓 `main`。

### 1. 起 Strapi

```bash
cd strapi
cp .env.example .env   # dev 默认值：sqlite + 密码登录，开箱即用
npm install            # postinstall 自动应用 patches/
npm run develop        # http://localhost:1337/admin（首启注册 admin 账号）
```

首次启动 `src/bootstrap/site-bootstrap.js` 幂等完成：`zh-Hans` locale、
`seed-import` / `preview-reader` 两个 API token（分别落 `.seed-token` /
`.preview-token`）、`next-revalidate` webhook（Bearer `WEBHOOK_TOKEN`）、
public 只读权限。内容模型（6 CT + 27 组件）已内置在 `src/api/` 与
`src/components/`，无需手工建模。dev 端口标准 1337；sqlite 库落
`.tmp/data.db`。SSO 登录体系默认关闭，启用步骤见 `strapi/README.md`。

### 2. 导入示例种子

```bash
cd content-seed
pnpm install   # 或 npm i（仅脚本依赖）
STRAPI_URL=http://localhost:1337 npm run seed
```

- 脚本枚举 `content/*.json` 全量幂等导入（slug upsert，保留发布状态），
  `home.json` 先行（site-config 单例在其内），其余按文件名序；
- 媒体按文件名引用 `media/` 下占位件，导入时自动上传并回填为媒体对象；
- token 读取 `<本仓>/strapi/.seed-token`（bootstrap 首启自动生成）；
- 换 Strapi 库或重导 seed 后若前台见旧内容，删除 `web/.next` 再起 dev
  （dev 期 force-cache 对同 URL 会命中上一轮 fetch-cache 残留）。

### 3. 起 web

```bash
cd web
pnpm install
STRAPI_URL=http://localhost:1337 SITE_URL=http://localhost:3001 pnpm dev
```

环境变量全表见 `web/.env.example`。冷启动验证口径：seed 导入后首页渲染
9 个区块（hero / signal-band / card-grid / process-flow / split-media /
stat-strip / logo-wall / content-grid / cta-band），about 栏目页含
solution-list 折叠列表，`/insights` `/insights/all` `/news` 列表页可达；
admin 内改内容并发布 → webhook 触发 `/api/revalidate` → 前台刷新可见。

### 4. 测试与类型

```bash
cd web && npx vitest run && npx tsc --noEmit
```

测试 fixture 单一源 = `content-seed/content/*.json`（seed 即 API 形状）；
seed 未覆盖的布局变体用内联占位 fixture 补测。改 seed 时同步改断言。

---

## 二、净化面清单（template 分支已做的示例化）

| 面 | 处理 |
| --- | --- |
| 业务页 seed | 删除六个业务栏目 seed；保留 `home.json`（首页 9 区块含 carousel hero 与 logo-wall + about 栏目页含 solution-list）、`insights.json`（洞察栏目页 + insightEntries×4 + 外链 news×3）、`huaqiao.json`（子站单页）、`news.json`（1 条站内态）、`whitepaper.json`（landing 语义保留） |
| 真实图片/媒体 | 全部删除；`content-seed/media/` 换程序生成占位件（og 1200×630 / cover 800×450 / panel SVG / 子站 logo SVG） |
| logo / favicon | `web/public/logo/logo-sample.svg`、`web/src/app/icon.svg` + `apple-icon.png`（favicon.ico/icon2.png 随业务资产删除，按需补） |
| 站名/品牌串 | OG_SITE_NAME=示例站点、alternateName=Example Site、chrome 回退文案、JSON-LD logo 路径 |
| globals.css | 真实背景图引用移除（换令牌渐变）、内联品牌渐变令牌化、溯源注释中性化；**令牌结构与 10 区块类名骨架、gov 皮肤体系原样保留** |
| 域名 | `web/.env.example` 与 `deploy/` 全部 example.com；nginx 模板更名 `example.conf.template`，301 map 缩为 3 条示例 |
| 业务文档 | v0.3 迁移叙事、url-plan、seo-asset-migration、legacy-cleanup、`.scratch/` 工单全删；保留 ADR / schema / research / agent 工作流文档 |
| formUrl | site-config 与各 cta override 一律 `#` 占位（外链行为由测试内联 fixture 保证） |

净化后仍保留的脚手架能力（勿当业务残留误删）：`/huaqiao` 子站路由与
`data-skin=gov` 皮肤体系、landing 极简导航、draft 预览链路、webhook →
revalidate 链路、sitemap/robots/JSON-LD 生成层、部署编排。

---

## 三、cherry-pick 持续约定（main → template）

主分支（main）后续的**通用修复**应同步 cherry-pick 到 `template` 分支，
保持模板不腐化。判定「通用修复」的判据（全部满足才 pick）：

1. **不引入业务文案**（无真实产品/公司/项目名、无真实营销语句）；
2. **不引入业务皮肤**（不新增只为单一业务形态服务的样式/图片，令牌化例外）；
3. **不改变 schema 的业务语义**（字段新增若为通用能力可取，若仅服务特定
   业务内容形态则不取）。

典型可 pick：取数层/webhook/预览/部署的缺陷修复、依赖升级、测试基建改进、
无业务指向的组件契约修正。业务内容与品牌资产的提交一律不 pick。
冲突时以 template 的占位形态为准（保结构、去业务值）。
cn-strapi 源仓同理：其 `template` 分支为净化线（本仓 `strapi/` 的同步源），
main 的通用修复按同判据 cherry-pick 后重新拷入本仓。

---

## 四、site 枚举与 /huaqiao 子站改造清单

双站形态是脚手架能力：`site` 枚举 `main` / `hq`，hq 站路由前缀硬编码为
`/huaqiao`。新项目改造点（保持「区块零皮肤分支」原则不动）：

1. **schema**：`site` 枚举值改为自己的站点语义（docs/design/strapi-schema.md）；
2. **路由前缀**：`web/src/app/huaqiao/` 目录改名（子站路由段）、
   `web/src/app/huaqiao/[slug]/page.tsx` 同迁；
3. **URL 派生**：`web/src/components/chrome/HqChrome.tsx` 的 `hqPageUrl()`、
   `web/src/app/api/preview/route.ts` 的 hq 分支重定向、
   `web/src/lib/seo.ts` 的 `pagePath('hq', ...)` 前缀；
4. **取数**：`web/src/lib/strapi.ts` 各 `getHq*`/`site=hq` 过滤参数随枚举同步；
5. **导航**：`web/src/lib/nav.ts` 主站树与 HqChrome 的 hq nav 派生（slug `home`
   即子站根的约定）；
6. **皮肤**：`web/src/app/globals.css` 的 `[data-skin='gov']` 令牌段整体换肤；
7. **测试**：`tests/gov-pages.test.tsx`、`tests/seo.test.tsx` 中 hq 相关断言。

只要不需要双站，也可整体删除：去掉 huaqiao 路由、HqChrome、site-config-hq
schema 与 seed、gov 皮肤段，其余骨架不受影响（main 侧自成闭环）。

---

## 五、部署

`deploy/README.md` 为部署日 runbook（example 域名占位，TODO 项齐备：
三 token 分立、证书路径、MySQL 凭证、OBS 备份）。静态形态由
`web/tests/deploy-config.test.ts` 锁定。Strapi 服务构建上下文指向本仓
`strapi/`（代码随发行仓分发，volume 挂入容器）。
