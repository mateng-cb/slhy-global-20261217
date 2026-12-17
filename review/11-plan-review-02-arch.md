# 11 · 方案 + 执行计划架构评审（架构师 · 高见远）

- 评审日期：2026-12-17
- 评审对象：`docs/aiagent-platform.md`（下称「方案」）、`docs/plan.md`（下称「计划」）
- 对照材料：`review/00`、`02`、`08`、`09`、`10`；脚手架 `templatestrapicli/`（只读核实）；Strapi 5 官方文档（REST `status`、Draft & Publish、Preview、RBAC、Features & plans、官方博客 MFA 文章）
- 纪律：只评审，未改动 `docs/`、`review/` 既有报告与脚手架任何文件。凡标「推断」者为本人推断，其余为文本/代码中有证据的事实；Strapi 能力以官方文档 + 脚手架实际安装版本（`@strapi/strapi 5.49.0`、`next ^15.5.4`，见 `strapi/package.json`、`web/package.json`）为核实依据。

---

## ① 总体结论

**有条件通过。** 方向正确（复用脚手架、双入口、人审卡点、护栏全保留），但方案的**发布锁核心断言在 Strapi 5 上不成立**（REST 写请求默认即发布，持 create/update 权限的 token 就能上线内容），计划的 CSP 沿用旧静态站写法与 Next 15 硬冲突，且 hash→path 迁移、护栏任务化、部署回滚三块在计划中基本缺位；这三类问题修订前不应进入 A1/A3 实施。

---

## ② 问题清单

严重度口径：**阻断** = 按现文实施会产出与护栏相反的结果或导致平台不可用；**高** = 上线前必须解决，否则安全/迁移目标落空；**中** = 影响范围或工作量估算，应在对应阶段补任务；**低** = 表述/事实修正。

| 编号 | 严重度 | 问题 | 证据出处 | 影响 | 建议修订 |
|---|---|---|---|---|---|
| AR-01 | **阻断** | **「任何 API token 均无 publish 权限」在 Strapi 5 REST 上无法成立。** REST 的 `POST`/`PUT` 对开启 Draft & Publish 的内容类型**默认 `status=published`**：省略 `status` 即「创建并立即发布」/「更新并发布」；`PUT` 空体即「原样发布」。因此只要 token 拥有 `create` 或 `update` 权限点，它就能发布——并不存在一个可以单独摘掉的「publish 权限点」。A3-2 验收「写 token 直调 publish → 403」测的是一个不存在的接口。 | 方案 §五 L131-133、§六 护栏 1 L153；计划 A1-3 L70、A3-2 L84；Strapi 官方文档 REST API: status（"The REST API defaults to `published` for every request, including `POST` and `PUT` requests"）；脚手架另有自定义发布路由 `strapi/src/api/page/routes/page.js`（`POST /pages/:documentId/publish`，权限点 `api::page.page.publish`） | 发布锁目前只是 MCP 工具层「记得传 `status=draft`」的约定，Agent 直调 REST（方案路径③允许 Agent 直接 fetch）或工具漏参即误发布；护栏 1「从物理上消灭」不成立 | ① 在 Strapi 服务端加全局中间件/路由策略：对 **API token 鉴权的写请求**（非后台 JWT）强制 `status=draft`，显式 `status=published` 一律 403；② Agent token 不授予 `api::*.publish` 自定义路由权限；③ `draftAndPublish:false` 的类型（见 AR-05 第 3 点）对 Agent token 禁写；④ 验收改为四条：写 token `POST` 不带 status → 响应 `publishedAt` 为 null；带 `status=published` → 403；调自定义 publish 路由 → 403；对 D&P=false 类型 `PUT` → 403。方案 §五/§六相应改写为「服务端强制 draft」，而非「token 无 publish 权限」 |
| AR-02 | **高** | **T1.4 的 CSP 是旧静态站产物，与 Next 15 + 新架构硬冲突。** `script-src 'self'`：Next App Router 以内联 `<script>` 流式推送 RSC 载荷，无 nonce/`unsafe-inline` 即全站空白；`connect-src 'none'`：拦掉 RSC 导航预取（`/_next/...` 同源 fetch）、`/wall` 运行时轮询（方案 §八）、GA4、Formspree（T1.3 自己引入的两个服务）；`form-action 'none'`：拦托管表单原生提交兜底；`style-src 'self'`：拦内联 `style`；`frame-ancestors 'none'` + `X-Frame-Options: DENY`：拦掉 Strapi 后台「Open preview」iframe（脚手架 `strapi/config/admin.ts` 的 `allowedOrigins` 正是为了让后台嵌前台）；`img-src 'self' data:`：拦 admin 子域媒体（`STRAPI_URL=https://<ADMIN_DOMAIN>`，og:image 为绝对 URL，见 `deploy/README.md` §1）。 | 计划 T1.4 L45-46；方案 §八 L192；脚手架 `web/next.config.ts`（无任何 headers/CSP）、`deploy/nginx/nginx.conf`（无 add_header）、`deploy/nginx/templates/example.conf.template` L68-85 | 按现文实施：要么页面被 CSP 打白屏，要么验收时被迫放宽 CSP 使 T1.4 形同虚设 | 重写 T1.4：由 Next middleware 生成 **nonce CSP**（`next.config.ts`/middleware 下发，nginx 不再叠加冲突头），来源清单至少：`connect-src 'self' https://www.google-analytics.com https://*.google-analytics.com <托管表单域> https://<ADMIN_DOMAIN>`；`img-src 'self' data: https://<ADMIN_DOMAIN>`；`frame-ancestors https://<ADMIN_DOMAIN>`（XFO 仅在无 iframe 需求的响应上用）；`font-src` 按实际字体来源；验收加三条：后台预览 iframe 可用、GA4 事件到达、`/wall` 轮询无 CSP 拦截 |
| AR-03 | **高** | **2FA 在 Strapi 社区版无内置能力，且方案把达成 2FA 的唯一现实路径（SSO/IdP）推到了阶段 B。** 官方明确「Strapi does not ship a built-in TOTP second factor for local admin accounts」；SSO 为 Growth 附加/企业版功能（脚手架的 OIDC/Logto 是自研插件，默认关闭）。 | 方案 §五 L132、§七 阶段 A 表 A1 L170 与阶段 B L178；计划 A1-3 L70、阶段 B L92；脚手架 `strapi/README.md`「公司登录体系（默认关闭）」、`strapi/src/bootstrap/portal-application-auth.ts`、`strapi/src/server/portal-auth/*`；Strapi 官方博客 MFA 文章、Features & plans 页 | 护栏 1「publish 仅人工会话（Editor + 2FA）」在 A1/A3 期间无法兑现，形成文档自相矛盾；后台仅有单因子密码 + 公网暴露（见 AR-14） | 二选一并在 A1 落任务：(a) 把 Logto/OIDC 登录（含 IdP MFA）提前到 A1（需 Token Ocean 自有 IdP 租户，见 AR-10）；(b) 维持 SSO 在 B，则 A1 用「admin 子域 IP 白名单 / 认证代理（oauth2-proxy/Authelia 类）+ 强密码 + 限制本地登录」替代，并把护栏 1 的「2FA」改写为「后台入口网络层/代理层保护，2FA 随 SSO 落地」 |
| AR-04 | **高** | **发布锁的真实边界按 Astro 构建期取数模型叙述，与脚手架实际架构错位；且「代码里不存在读草稿分支」为事实错误。** 脚手架是请求期 ISR 取数（`force-cache` + tag，webhook → `/api/revalidate`），**没有内容 build 步骤**，所谓 `ai-ops` 的「build trigger」不存在（Agent 最多持 revalidate token，只能刷缓存）。代码中存在明确的草稿读取分支（`DraftOptions`/`fetchInit(draft)`、`status=draft`），由 `/api/preview` 校验 `PREVIEW_SECRET` 后开启 Next draftMode 触达；`web/src/lib/preview.ts` 在 env 缺失时回落到 dev 默认密钥；`deploy/README.md` §6 自留「当前 `status=draft` 匿名可读……收紧评估」待办。 | 方案 §5.1 L135-147、§六 护栏 1；计划 A3-1/A3-2 L83-84；脚手架 `web/src/lib/strapi.ts` L34-54、L135、L169、L341；`web/src/app/[slug]/page.tsx` L27、L45；`web/src/app/api/preview/route.ts` L41-45、L87；`web/src/lib/preview.ts` L17-19；`web/src/app/api/revalidate/route.ts` L36-41；`deploy/README.md` L158-160 | 按 5.1 验收（draft + build）通过不代表锁成立；真正的草稿外泄/误发布路径（AR-01、preview secret、匿名草稿可读）未被验收覆盖 | 将 §5.1 改写为「Next ISR 架构下的四道闸」：① REST 写默认 published → 服务端强制 draft（AR-01）；② `/api/preview`：`PREVIEW_SECRET` 强随机、与 `REVALIDATE_TOKEN` 分立、生产启动断言非 dev 默认值；错 secret → 401 且不下发 draftMode cookie；③ 匿名 `GET /api/<ct>?status=draft` 必须实测为 403/空（runbook 遗留待办转验收）；④ `/api/revalidate` 错 Bearer → 401（已有测试 `web/tests/revalidate.test.ts`）。删除「构建源数据」措辞与 `ai-ops` build trigger 角色 |
| AR-05 | **高** | **`private` 字段「REST 层不下发」没有落地机制与验收方法。** 脚手架无任何 private 字段实践；Strapi 内容类型建模器不暴露 `private` 开关（内核类型 `@strapi/types` 有 `Schema.Attribute.Private` 且 sanitizer 会剥离，但官方建模文档未列为可配项——**需在 5.49 实测**，属推断）。更关键：待审供需提交本身是草稿，若匿名可读草稿（AR-04③），访客联系人信息会在人工脱敏前先经公网 REST 暴露。 | 计划 A1-2 L69；方案 §二 路径③ L63；`review/09` §三-2「脱敏边界」（`private:true` 的说法同样未验证）；脚手架 `strapi/src/api/*/content-types/*/schema.json` 无 private 字段；`deploy/nginx/templates/example.conf.template` L90-114（admin 子域整站公网反代含 REST） | 核心商誉红线「真实联系人/底价不外泄」只停留在验收一句话 | A1-2 明确机制并三选一：敏感字段拆独立内容类型（public 角色无 find 权限）/ 自定义 controller 白名单投影（09 的 wall 端点思路）/ 响应 sanitize 中间件；`inquiries` 一律不进 public 读权限；加集成测试断言「public 响应不含敏感字段 + `status=draft` 匿名不可读」 |
| AR-06 | **高** | **迁移拓扑缺口：hash→path 路由映射、旧二维码 `/#post` 兜底、301 表、`gateway.tokenocean.net` 子域与现有 HTTPS 入口的共存方式，计划零任务。** `review/09` §四已有完整映射表与「boot shim 永久保留」结论，被新方案无声丢弃且无交代。脚手架 nginx 有 `map $canonical_redirect` 机制（仅示例条目）。 | 计划全文（A1-1 仅「按 site 枚举/路由/皮肤清单改造」）；`review/09` §四 L51-70；`README_zh-CN.txt` L10、L16、L28、L33（gateway 子域、原有 HTTPS 入口、二维码指向 `/#post`）；`deploy/nginx/templates/example.conf.template` L7-16；`deploy/docker-compose.yml` L14-20（compose nginx 自任 80/443 唯一入口） | 上线即出现：旧二维码/旧物料 404、SEO 迁移中断、与新 nginx 抢 80/443、HSTS `includeSubDomains` 波及 gateway 子域 | A1-1 增加「路由映射表 + nginx 301 map + boot shim（命中旧 hash `location.replace`）」；A3 增加「切域 runbook：现有 HTTPS 入口与新 compose 栈的主从关系、gateway 子域路由保留、HSTS 范围确认」 |
| AR-07 | **高** | **方案列出的护栏在计划中大多没有任务与验收**（详见 ③ 映射表）：`ai_audit_log`、`aiGenerated` 标记与一键还原、事实白名单、发布前交叉核查、prompt injection 四层防线（含访客提交的反垃圾：蜜罐/时间陷阱/限流/Turnstile，09 有、计划丢）、成本控制（去网关后的承接者）、L1 visual diff + 构建产物 diff、L2 强制技术复核（分支保护）。 | 方案 §六 L153-157、§四 L120-125；计划 A2 L76-77、A3 L83-84 仅两项；`review/09` §三-3 反垃圾设计 | 护栏是「声明」而非「交付物」，A3 验收时无据可查 | 见 ③ 表「建议归属阶段」；审计必须落在 **Strapi 服务端**（lifecycle/middleware 记录 token 标识、动作、对象、diff 摘要），不能只放 MCP 层——Agent 持写 token 可绕过 MCP 直调 REST |
| AR-08 | 中 | **不引入 AI 网关的理由基本成立，但丢失的能力与承接者未交代。** 相对 `review/10`：预算硬顶从「网关强制 $50 硬顶」退化为「供应商原生额度 + Agent 侧调用计数」，后者无人负责实现且 Agent 直调/CI 审查不计入；统一审计丢失。 | 方案 §六 护栏 5 与 L159；§九 L202；`review/10` L28、L157、L196 | 预算口径变为软限制，「CI 审查 token 并入预算口径」没有执行机制 | 保留「不引入网关」结论，但补：A2 任务「MCP 工具层调用计数 + 月度用量报表」；CI 审查与 Agent 调用共用同一供应商账号以共享硬额度；在方案 §九 明确「硬顶 = 供应商账号额度，平台侧为软顶」 |
| AR-09 | 中 | **L0 / L-1 / L1 / L2 命名与划分不自洽。** 表格顺序为 L0→L-1→L1→L2；L-1「增删排序现有 block（拖拽或 Agent）」与 L1「加一张卡片（改代码）」边界重叠——在 Dynamic Zone 下，card-grid 内增删卡片是组件字段操作，不写代码。 | 方案 §四 表 L111-116 与注 L118 | 运营/Agent 无法判定一次改动走哪条路径、对应哪种审查 | 重命名为 L0 内容字段 / L1 布局（现有区块，CMS 操作）/ L2 新增区块（写代码，visual diff）/ L3 结构与交互（技术复核），并给出唯一判定规则：改的是 **CMS 字段** 还是 **仓库代码** |
| AR-10 | 中 | **阶段 B「SSO 启用即可」过度乐观。** 脚手架登录体系是绑定公司 Logto 的自研插件（目录同步、手机号解析、webhook 签名），并非通用 OIDC 连接器；Token Ocean 需自有 IdP 租户；官方 SSO 为付费功能（脚手架以自研插件绕过）。 | 方案 §七 阶段 B L178；计划 L92；脚手架 `strapi/src/server/portal-auth/*`（12 个测试文件）、`strapi/README.md`「公司登录体系」 | 与 AR-03 联动：若 2FA 依赖 SSO，则 SSO 工作量被低估 | 改为「需建设 IdP 租户并适配自研插件，工作量待评估」，与 AR-03 一并决策 |
| AR-11 | 中 | **内容语言未列入改造清单。** 旧站为英文国际门户；脚手架单 locale `zh-Hans` 硬编码（bootstrap 写死默认 locale、每个取数查询带 `locale=zh-Hans`、测试断言）。 | `public/content.js` 首段（英文文案）；`strapi/src/bootstrap/site-bootstrap.js` L26-48；`web/src/lib/strapi.ts` L131、L164、L190 等全部查询；计划 A1-1 L68 | A1-1 工作量低估；sitemap/JSON-LD `inLanguage`、后台字段语言等连带 | A1-1 增加「默认 locale 切 `en`（或 en + zh-Hans 双语）」，并评估是否保留双站 skin 体系（Token Ocean 不需要 `/huaqiao` 子站时按 README §四 整体删除） |
| AR-12 | 中 | **访客提交（`/market/submit`、询盘）无端点、权限、反垃圾、通知设计。** 09 的 `listing-submissions`（public 仅 create、草稿入库、邮件通知运营、蜜罐 + 时间陷阱 + 限流）被丢弃；在 Next 下是 Route Handler 转发还是直连 admin 域 REST 未定，CSP 来源随之变化。 | 计划 A1-2 L69；`review/09` §三-2、§三-3；方案 §六 护栏 4 L156（只讲注入防线，不讲入口） | 转化主链路（替 mailto）与 prompt injection 的第一道入口没有设计 | A1-2 补「提交端点 + 权限（public 仅 create，草稿）+ 反垃圾四件 + 运营通知」，与 T1.2 审核 SLA 对齐 |
| AR-13 | 中 | **部署/回滚/监控描述沿用静态站模型，未覆盖常驻进程栈。** 「Next 构建 + 原子切换 + 秒级回滚」是 09 的 symlink 模型；实际为镜像替换 + 单副本重启（短暂不可用）、Strapi 代码 rsync + 容器内 build、数据库 schema 变更不可逆（无 down migration），回滚须配套 DB 快照；无 CI 配置、无健康检查（`deploy/web.Dockerfile` 无 HEALTHCHECK，compose 仅 mysql 有 healthcheck）、无监控；服务器规格与备份（`backup.sh` 面向华为云 OBS）未在计划体现。 | 计划 A3-1 L83；`deploy/README.md` §4-§5、`deploy/docker-compose.yml` L104-122、`deploy/web.Dockerfile` L49-51；`review/09` §五「最大风险与回退」 | 从「静态站零进程」变为「3 个常驻服务 + 数据库」，运维责任与故障面实质增加，计划无感知 | A3-1 改写为「发布/回滚 runbook」：镜像 tag 回滚、发布前 DB 备份、发布后 smoke（首页、`/wall`、preview、revalidate 401）；新增「监控告警 + 日志保留 + 备份恢复演练」任务；写明服务器规格（脚手架默认 2C4G）与 CI runner 来源 |
| AR-14 | 低 | **Strapi 管理端暴露面后退。** 脚手架把 admin 子域整站（后台 + REST + uploads）公网反代；09 要求「独立子域 + IP 白名单」，计划只写「登录」。 | `deploy/nginx/templates/example.conf.template` L88-114；`review/09` §四 nginx 要点；计划 A1-3 L70 | 后台登录页暴露公网，配合无 2FA（AR-03）风险叠加 | A1-3 加「`/admin` 与 `/admin/*` 路径 IP 白名单或认证代理；REST 保持公网（`STRAPI_URL` 所需）」 |
| AR-15 | 低 | **现状事实小错。** 组件数为 10 section + 9 element + **8** shared = 27（`strapi/README.md` 明示），计划 A0-1 验收写「9 shared」；方案 §三 L101 称「`split-media` 的 `rightPanel.kind` 有 6 种」，该枚举实际定义在 `elements/media-panel.json` 的 `kind`（生成器可覆盖，仅表述需修正）。 | 计划 A0-1 L61；方案 L101；脚手架 `strapi/README.md` 组件段、`strapi/src/components/elements/media-panel.json` L8-11 | 验收数字对不上 | 请工程师核对后修正 |
| AR-16 | 低 | **GA4 与隐私合规。** 国际站接 GA4 需 cookie 同意（GDPR/ePrivacy）；旧站「零 cookie」优势消失；`inquiries` 若存 IP/UA 属 PII 处理。 | 计划 T1.3 L40；`review/00` §三「隐私页不满足 GDPR 最低条款」 | 合规缺口 | T1.3 补「同意横幅 + 隐私政策更新」；A1-2 明确 inquiries 字段最小化与保留期 |
| AR-17 | 低 | **Agent 凭据保管与运行环境隔离未写明。** 「无生产直写」依赖 Agent 运行环境不持有 SSH/镜像仓库凭据；dev bootstrap 创建的 token 为永久有效（`lifespan: null`）；`.seed-token`/`.preview-token` 已 gitignore（好）。 | 方案 §九 L201；`strapi/src/bootstrap/site-bootstrap.js` L53-103；`.gitignore` L30-31 | 凭据泄漏即发布锁失效 | 在方案护栏 1 补「Agent token 有期限 + 轮换、不入仓库、Agent 环境无部署凭据」，A3 验收加一条 |

---

## ③ 护栏 → 任务映射表

| 护栏（方案 §六 / §四） | 对应任务（计划） | 是否缺失 | 建议归属阶段 |
|---|---|---|---|
| 1 发布锁：token 无 publish 权限 | A1-3（RBAC）、A3-2（渗透自测） | 部分：断言不成立（AR-01）、验收测错对象（AR-04） | A1-3 加「服务端强制 draft 中间件」；A3-2 按本报告 AR-01 第 ④ 点重写四条验收 |
| 2 审计 `ai_audit_log` | — | **缺失** | A1-3（Strapi lifecycle/middleware 服务端记录）；A2 的 MCP 工具层附带记录 |
| 2 `aiGenerated` 标记 + 一键还原 | — | **缺失** | A1-2（字段建模 + 还原入口；可结合社区版 14 天 Content History） |
| 3 幻觉三层：system 红线清单 | A0-2（硬规则） | 部分 | A0-2 |
| 3 事实白名单 + 数值 diff 校验 | — | **缺失** | A2-1（MCP 工具写内容前校验数字来源） |
| 3 发布前轻模型交叉核查 | — | **缺失** | A2-1 或 A3-1（作为人审卡点前的自动检查） |
| 3 组件感知（契约层） | A0-1、A0-2 | 不缺 | A0 |
| 4 Prompt injection：`<untrusted_data>` 转义 | — | **缺失** | A2-1 |
| 4 工具面收窄（仅 `listing_review_assist`） | A2-1（隐含） | 部分（无验收） | A2-1 明确工具白名单与「无出站通道」验收 |
| 4 输出结构化只进 flag/score/summary | — | **缺失** | A2-1 |
| 4 红队样本回归 | — | **缺失** | A3-2 扩为「发布锁 + 注入」两组回归 |
| 4 访客提交入口反垃圾（09 遗产） | — | **缺失** | A1-2 |
| 5 成本：分级路由 | — | 缺失（Agent 编排配置，无人负责） | A2-1 |
| 5 预算：供应商额度 + 调用计数 | — | **缺失** | A2-1（计数）+ A3（预算口径说明） |
| 5 结果缓存 + 单任务 token 上限 | — | **缺失** | A2-1 |
| L1 visual diff + 构建产物 diff | —（仅风险表提及） | **缺失** | 新增 A2 或 A3 任务「CI 预览站 + 截图基线 + 产物 diff 报告」；脚手架无 CI 配置，需从零建 |
| L2 强制技术复核 | — | **缺失** | A3-1（仓库分支保护 + 必需评审） |
| 无生产直写 | — | 部分 | A3-1（CI/人工独占部署凭据） |

---

## ④ 迁移与部署拓扑缺口清单

| # | 缺口 | 现状证据 | 建议 |
|---|---|---|---|
| D1 | hash → path 路由映射、nginx 301 map、boot shim、`/#post` 旧二维码 | `review/09` §四 有完整方案；计划无任务；脚手架 nginx 仅有示例 map | A1-1 增任务；shim 永久保留 |
| D2 | 现有 HTTPS 入口 / `gateway.tokenocean.net` 与 compose nginx（自任 80/443 唯一入口）的主从关系 | `README_zh-CN.txt` L10/L16/L28；`deploy/docker-compose.yml` L14-20 | A3 切域 runbook 明确：现有入口反代到新栈，或新栈接管并保留 gateway 路由 |
| D3 | HSTS `includeSubDomains` 范围（波及 gateway 子域） | `review/02` P0-1；计划 T1.4 L45 | 切域前确认 gateway 全站 HTTPS 与证书有效 |
| D4 | Strapi 管理端暴露面（admin 子域整站公网） | nginx 模板 L88-114 | `/admin` 路径白名单/认证代理 |
| D5 | 常驻进程监控、健康检查、日志 | 无 HEALTHCHECK/无监控 | A3 新增 |
| D6 | 回滚：镜像 tag 回滚 + DB 快照（schema 变更不可逆） | `deploy/README.md` §4、§6 恢复演练 | A3-1 改写为 runbook |
| D7 | 服务器规格与资源（Next SSR + Strapi + MySQL 同机；构建移出服务器） | `deploy/README.md` §2「2C4G」；镜像先行策略 | 计划写明并做压测（`/wall` 轮询 + ISR 再生） |
| D8 | CI runner 与预览环境（visual diff 依赖） | 脚手架无 `.github`/CI 配置 | 与 ③ 中 L1 任务一并新增 |
| D9 | 备份目标（脚本面向华为云 OBS） | `deploy/backup/*` | 按目标云改写并演练恢复 |
| D10 | 内容语言 locale（en） | bootstrap/取数硬编码 zh-Hans | A1-1 |
| D11 | 媒体与 CSP 来源（admin 域名绝对 URL） | `deploy/README.md` §1 | 并入 T1.4 重写 |
| D12 | `/wall` 实时端点（Next Route Handler 转发 + 60s 再生 + 字段白名单 + 限流） | 方案 §八 L192 仅一句；09 有 proxy_cache + limit_req 设计 | A2-2 增任务；`listings` 白名单字段与 AR-05 联动 |

---

## ⑤ 方案做得好的地方

1. **复用而非重建**：脚手架核实确有 ISR + tag 失效 + webhook、draftMode 预览、sitemap/robots/JSON-LD 层、compose 部署与 19 个测试文件（`web/tests/`），「不是选型而是定义 Agent 如何介入」的定位成立。
2. **A0 组件契约层从 schema 生成、禁止手写**：正确且可行——变体枚举确在 `strapi/src/components/**/*.json`（如 `split-media.theme`、`media-panel.kind`），生成器可直接抽取。
3. **5.1 指出「直调 publish 403 不充分」的方向正确**，只是真正的洞在 REST 默认 published（AR-01），修订后即成为坚实的发布锁设计。
4. **双入口并列、人是唯一确认点**：与 Strapi 的 Dynamic Zone 能力天然对齐，避免了 10 号方案「改布局必须写代码」的运营门槛。
5. **护栏清单五条全部保留**，并新增「组件感知缺位是幻觉源头」的根因补充。
6. **线①红线与技术栈解耦**，明确「不随迁移消失、A3 前打钩」。
7. **不引入独立网关**对「单 Agent 直连」拓扑是合理的减法（前提是承接任务补齐，见 AR-08）。
8. draftMode 预览响应为 `Cache-Control: private, no-store`（脚手架研究文档引官方），预览不会污染 ISR 缓存——预览链路本身设计稳健。

---

## ⑥ 给主理人的修订建议（按优先级）

**P0（修订前不进入 A1/A3 实施）**
1. 重写方案 §五/§六护栏 1 与计划 A3-2：以「Strapi 服务端对 token 写请求强制 `status=draft`」替代「token 无 publish 权限」，验收四条（AR-01）。
2. 重写 5.1 为「Next ISR 架构下的四道闸」，删除「构建源数据」「`ai-ops` build trigger」措辞，补 preview secret / 匿名草稿可读 / revalidate Bearer 验收（AR-04）。
3. 重写 T1.4：nonce CSP + 明确来源清单 + 三条新验收（AR-02）。

**P1（A1 开工前补齐）**
4. 决策 2FA 路径并与阶段 B 的 SSO 口径对齐（AR-03、AR-10）。
5. A1-2 补 `private` 字段机制 + 集成测试，`inquiries` 不进 public 读权限；`draftAndPublish:false` 类型对 Agent 禁写（AR-05）。
6. A1-1 补路由映射/301/boot shim 与 locale 切换；A3 补切域 runbook 与 gateway 子域共存（AR-06、AR-11）。
7. A1-2 补访客提交端点、权限、反垃圾、通知（AR-12）。
8. A1-3 补服务端 `ai_audit_log` 与 `aiGenerated` 标记（AR-07）。

**P2（A2/A3 前补齐）**
9. 新增 CI 预览 + visual diff/产物 diff、分支保护任务；新增监控/备份/回滚 runbook 任务（AR-07、AR-13）。
10. A2-1 明确 MCP 最小可用集及其护栏验收：`list_components`、读草稿、写草稿（强制 draft）、`listing_review_assist`（结构化输出、无出站）、调用计数；其余护栏逐条挂到该任务。
11. 文本修订：L0–L3 重命名与判定规则；成本「硬顶/软顶」表述；组件数 10+9+8；GA4 同意与隐私；admin 路径保护；Agent token 期限与轮换。
