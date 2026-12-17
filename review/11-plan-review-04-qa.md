# 11 · 「方案 + 执行计划」质量视角评审（严过关 · QA）

- 评审日期：2026-12-17
- 评审对象：`docs/aiagent-platform.md`（正式方案）、`docs/plan.md`（执行计划）
- 对照基线：`review/00`（综合）、`01`~`05`（分报告）、`06`/`07`/`08`（兼容与设备矩阵）
- 佐证方式：只读查看 `templatestrapicli/`（脚手架）与 `public/`（旧站）代码；**未修改任何既有文件、未安装软件、未启动服务、未跑构建**
- 标注约定：「事实」= 文本或代码中有证据；「推断」= 基于通用行为或间接证据的判断，需在实施时验证

---

## ① 总体结论

**有条件通过。** 一句话理由：两条线的方向正确、发布锁的「draft + build 绕过」洞察到位，但计划**没有任何测试任务与 CI 任务**，14 条任务级验收中仅 2 条可直接执行、11 条弱可测、5 条不可测（含方案第七节 4 行则共 18 条：可测 2 / 弱可测 11 / 不可测 5），A3-2 发布锁仅 2 条断言远不足以证明「人独占发布」。

放行条件（按优先级）：

1. **重写全部弱可测 / 不可测验收**（见②），否则 A3「线①全部打钩」无法客观成立；
2. **补「测试 + CI」任务**：计划通篇没有测试任务，而脚手架已有 31 个测试文件（`web/tests` 19 个 + `strapi/src/server/portal-auth/__tests__` 12 个，事实）却**没有任何 CI 配置**（脚手架无 `.github/`，事实）；方案 5.1 承诺的「写进 CI lint/校验」与第四节承诺的「CI visual diff」目前都没有承载任务；
3. **发布锁验收从 2 条扩到至少 12 条**（见⑤），特别是 `draftAndPublish:false` 内容类型「保存即上线」的旁路（事实：`insight-entry`、`site-config-main`、`site-config-hq` 三个类型 `draftAndPublish:false`）与生产环境开发默认密钥回落（事实：`web/src/lib/preview.ts` 与 `web/src/app/api/revalidate/route.ts` 在 env 缺失时回落到固定的 dev 默认值）；
4. **修正 4 处与代码事实不符的表述**（见②备注与⑧）。

---

## ② 验收标准可测性表

判定口径：**可测** = 给定命令/断言即可客观判定；**弱可测** = 方向对但缺步骤、阈值或数据；**不可测** = 主观判断或无法构造验证。

### 2.1 `docs/plan.md` 线①（T1.1 ~ T1.5）

| 任务 | 原验收（摘要） | 判定 | 问题 | 改写后的可测验收 |
|---|---|---|---|---|
| T1.1 实体与信任信息 | 任意访客 30 秒内找到「谁在运营、如何联系、是否可信」；实体信息在 `site-config-main` 集中配置 | **弱可测** | 「30 秒内」是主观时间；「可信」不可度量 | (a) `curl -s https://<host>/company \| grep -c "<实体全称>"` ≥1，页脚同法；(b) `strapi/src/api/site-config-main/content-types/site-config-main/schema.json` 含 `legalName` / `registeredAddress` / `contactPhoneOrBooking` / `team` / `linkedinUrl` 五个字段（名称可变，字段必须存在）；(c) `grep -rn "<实体全称>" web/src strapi/src` 命中 0 次（证明未硬编码）；(d) 人工：3 名未参与项目的人各在首页→Company 页找三要素，记录用时，中位数 ≤30s |
| T1.2 商机墙真实性 | 无任何访客会把示例当真实商机；审核 SLA 在提交页可见 | **弱可测** | 「无任何访客」是绝对化主观命题 | 二选一后验收：(a) 真实条目路径：`GET /api/listings?status=live` 返回 ≥2 条且每条 `reviewedBy` 非空、`reviewedAt` 非空；(b) 示例路径：首页与 `/market` 的服务端 HTML 中均含 `data-example-banner="true"` 元素，且每条示例 listing 的渲染 DOM 含 `data-example="true"`；另 `curl -s /market/submit` 含「审核人/响应时限/拒绝标准」三段文本。视觉检查：390×844 截图中横幅位于首屏且对比度 ≥4.5:1（axe） |
| T1.3 转化通道去 mailto 单点 | 邮件客户端缺失的访客仍有可用转化路径；GA4 能收到表单/CTA 事件 | **弱可测** | 缺「无邮件客户端」的构造方法；GA4 收数只能人眼看 DebugView | (a) Playwright 在未注册 mailto 协议的上下文（默认即无 handler）打开 `/contact`：页面存在可见表单与非 mailto 的替代链接；点击 mailto 链接后页面出现可见兜底提示；(b) 提交表单（测试模式）→ 页面出现成功态，且托管表单服务后台收到 1 条；(c) `window.dataLayer` 中依次出现 `cta_click` / `mailto_click` / `copy_click` / `form_submit` 四个事件（E2E 断言）；(d) 人工：GA4 DebugView 实时看到同一事件一次（上线后验收） |
| T1.4 安全响应头 + CSP | `curl -I` 逐头核验；CSP 下页面无资源被拦 | **弱可测** | 头部清单明确（可测），但「无资源被拦」缺自动化；**且 CSP 值与新栈冲突**（见备注） | (a) 对首页、任一 article、`/sitemap.xml`、`/robots.txt`、admin 子域各执行 `curl -sI`，脚本断言包含：`content-security-policy`、`x-content-type-options: nosniff`、`x-frame-options: DENY`、`referrer-policy: no-referrer`（或更严）；(b) E2E：在全部 sitemap URL 上监听 `securitypolicyviolation` 事件与 console 中 `Refused to ... Content Security Policy` 文本，命中数 = 0；(c) HSTS 仅在 `curl -sI https://<主域>`、`https://<www>`、`https://<admin 子域>` 全部 200 且证书有效后，才断言 `strict-transport-security` 存在 |
| T1.5 代码缺陷回归 | 三个场景回归通过，键盘可离开首屏、非 6 倍数不空屏、移动端无手势竞争 | **弱可测** | 场景有名字、无步骤与断言；新实现中对应组件尚未确定（事实：脚手架 `web/src/components/elements/Carousel.tsx` 没有任何 `onKeyDown`/roving tabindex 代码） | 先建立「旧场景→新组件/路由」映射表，再写 3 条 E2E：(a) 键盘：在目标页从 `skip-link` 起连续 Tab 60 次，记录每次 `document.activeElement`，断言焦点离开首屏区块并在 60 步内到达页脚末链接，且任意两个焦点间不出现「A→B→A→B」循环；(b) 轮播：用 0/1/5/6/7/13 条数据各跑一遍，手动触发 Next 直到回到起点，断言每帧可见条目数 >0 且 ≤ 每页上限；(c) 手势：390×844 下点击面板标题后 100ms 内发起 `window.scrollBy(0, 600)`，等待 800ms，断言 `scrollY` 变化在用户滚动值 ±50px 内（无自动跳滚）；`prefers-reduced-motion` 下延迟为 0 |

> **T1.4 备注（重要，事实 + 推断）**
> - 事实：T1.4 的 CSP 值（`script-src 'self'; connect-src 'none'; form-action 'none'`）与 T1.3 直接冲突——GA4 需要加载第三方脚本并发送到 `google-analytics.com`，Formspree 需要表单提交到第三方域。按 T1.4 原值上线，T1.3 的 GA4 与托管表单必被 CSP 拦截。
> - 推断（基于 Next 15 App Router 通用行为，需在脚手架实测）：Next App Router 会在 HTML 中注入内联启动脚本，React 的 `style` 属性会写入内联样式；`script-src 'self'`（无 nonce）与 `style-src 'self'`（无 `'unsafe-inline'`）会导致水合失败/样式失效。Strapi admin 在独立子域，可用独立且更宽的 CSP。
> - 事实：脚手架 `deploy/nginx/` 下 `nginx.conf` 与模板均无任何 `add_header` 安全头。T1.4 的落点是 `deploy/nginx/templates/example.conf.template`（以及 Strapi admin 子域的 server 块），不是旧站的 nginx 示例。
> - 建议：T1.4 改为「**先出一张来源清单（脚本/样式/图片/连接/表单各自允许的域），再据此生成 CSP，再用 (b) 的自动化做闭环**」，而不是沿用旧站的静态站 CSP。

### 2.2 `docs/plan.md` 线②（A0 ~ A3）

| 任务 | 原验收（摘要） | 判定 | 问题 | 改写后的可测验收 |
|---|---|---|---|---|
| A0-1 契约生成 | 契约能枚举全部 10 section + 9 element + 9 shared | **可测**（数字有误） | 事实：脚手架实际为 10 section / 9 element / **8** shared（`strapi/src/components/shared/` 下 8 个 JSON）。按原验收会「永不通过」或「被迫凑数」 | (a) 生成脚本输出的 `__component` 条目数 = `find strapi/src/components -name '*.json' \| wc -l`；(b) 每个 JSON 文件名都能在契约中找到对应 `section.*` / `element.*` / `shared.*` 条目；(c) 抽样断言：契约中 `split-media.rightPanel.kind` 的枚举值集合 = `split-media.json` 中的枚举值集合（脚本比对，不靠人眼）；(d) 幂等：连续运行两次生成脚本，`git diff` 为空 |
| A0-2 硬规则 | 未读契约的产出视为幻觉 | **不可测** | 这是一条政策声明，不是验收条件；「是否读过」在 Agent 运行时无法客观判定 | (a) `grep -c "component-catalog" CLAUDE.md docs/agents/domain.md` 各 ≥1；(b) CI 守卫：任一 PR 若改动 `strapi/src/components/**/*.json`，必须同时改动 `docs/agents/component-catalog.md`，否则 PR 检查失败；(c) 在 PR 中重新运行生成脚本，`git diff --exit-code docs/agents/component-catalog.md` 通过（证明契约与 schema 同步） |
| A1-1 业务净化 | 无任何「示例站点/example.com」残留 | **弱可测** | 关键词清单不完整；事实：脚手架还有 `huaqiao` 子站路由、`HqChrome`、gov 皮肤、`locale: 'zh-Hans'` 硬编码（`web/src/lib/strapi.ts`），这些对英文站同样属于「占位残留」 | 定义「残留清单」后 CI 执行 `grep -rn` 计数为 0：`example.com`、`huaqiao`、`示例站点`、`占位`、`模板站`，以及**若站点为纯英文**则含 `zh-Hans`；范围限定 `web/src`、`strapi/src`、`content-seed`、`deploy`。另复用脚手架已有的 `web/tests/deploy-config.test.ts` 中「模板不含业务域残留」用例模式，扩成全仓用例 |
| A1-2 内容建模 | 后台可编辑三类内容；private 字段 REST 层不下发 | **弱可测** | 「可编辑」缺角色与最小字段；「不下发」缺调用身份（匿名？AI token？） | (a) 以 Editor 角色登录后台，分别创建 article / listing / inquiry 各 1 条并填满必填字段，保存草稿成功；(b) `curl -s /api/listings`（匿名）与 `curl -s -H "Authorization: Bearer <写 token>" /api/listings` 两个响应的 JSON 中均不出现 `private` 字段名（`jq` 断言）；(c) 匿名 `GET /api/inquiries` 返回 403（询盘含 PII，不应公开读） |
| A1-3 RBAC + 登录 + webhook | 登录进后台；draft/publish 可用；发布触发 revalidate | **弱可测** | 未定义三角色各自的权限矩阵；「触发 revalidate」未说明如何观察到前台变化 | (a) 权限矩阵测试（见⑤ PL-12）：三角色 × 动作，逐格断言 2xx/403；(b) Editor 后台登录成功，`ai-writer` 角色不能登录 admin（若设计为不能）；(c) 发布→前台：修改一条已发布 page 的草稿标题为 `SENTINEL-<随机串>`→ publish → 断言 10s 内 `curl -s /<slug>` 含该串（ISR 已翻转），且 Next 日志或 webhook 日志出现一次 `entry.publish` 对应的 revalidate 200 |
| A2-1 MCP 工具层 | 高频操作对话化完成 | **不可测** | 「高频操作」「完成」均未定义 | 把「高频操作」固化为脚本化清单（至少 6 条）：读页面 X、列出组件（返回 10/9/8 个条目）、按契约创建 draft article（字段全部合法）、审一条供需返回 `{flag, score, summary}` 结构、提交不存在的组件名 `section.foo` 被拒、尝试 publish 被拒。每条给定输入、预期 Strapi 状态（draft、`aiGenerated=true`、审计表新增 1 行）与预期工具返回码；由 MCP 客户端脚本逐一调用断言 |
| A2-2 运营后台 | 运营无技术完成布局日常变更 | **弱可测** | 缺任务清单与成功标准 | 选 1 名非开发人员，按脚本执行 4 项：新增一个 block、删除一个 block、调整两个 block 顺序、修改 hero 标题→ 预览 → 发布。成功标准：无需开发介入完成 4/4；发布后 10s 内前台呈现一致；全程 ≤15 分钟。组件层用脚手架已有的 `home-sections.test.tsx` 等做渲染回归 |
| A3-1 构建 + 原子发布 | 发布可秒级回滚 | **弱可测** | 「秒级」无数值；未区分「代码回滚」与「内容回滚」；事实：脚手架为 Next standalone SSR 容器 + ISR + named volume `next_cache`（`deploy/docker-compose.yml`、`deploy-config.test.ts`），不是静态产物切换 | (a) 代码回滚：部署版本 N 后切回 N-1 镜像，从执行切换命令到 `curl` 返回 N-1 特征串的时间 ≤60s，切换期间每秒探测一次、5xx 次数 = 0；(b) 内容回滚：对一条 AI 生成并已发布的内容执行「一键还原」→ 10s 内前台恢复旧版本；(c) 回滚后 ISR 缓存一致性：回滚后对 5 个核心 URL 逐一 curl，内容均属 N-1（防 named volume 残留缓存） |
| A3-2 发布锁渗透自测 | 两条全过；AI 进程 kill 后人工发布不受影响 | **可测但严重不充分** | 两条断言可执行；「kill 后不受影响」缺构造方法 | 见⑤（至少 12 条），其中 PL-02、PL-11 对应本条 |

### 2.3 `docs/aiagent-platform.md` 第七节分期表（4 行）

| 里程碑 | 原验收（摘要） | 判定 | 改写后的可测验收 |
|---|---|---|---|
| A0 组件契约 | Agent 读契约即可枚举全部 section/element 及字段/变体枚举；改动 schema 后重生成契约同步提交 | **不可测**（前半） | 前半改为「契约抽样断言」：在**不给 Agent 访问 schema 文件**的新会话中提问「列出 `split-media.rightPanel.kind` 的全部枚举值与 `card-grid.theme` 的全部取值」，逐字比对 schema（脚本比对）。后半 = A0-2 (b)(c) |
| A1 底座复用 | 登录可进后台；Dynamic Zone 拖拽可拼页；内容 draft/publish 可用；发布触发 revalidate | **弱可测** | 同 A1-3；「拖拽可拼页」并到 A2-2 的脚本化任务 |
| A2 双入口 | 日常高频操作全部对话化；运营无需技术完成布局日常变更 | **不可测**（前半）/ 弱可测（后半） | 同 A2-1、A2-2 |
| A3 发布闭环 | 写 token 调 publish 返回 403；写 draft 后 build 断言 draft 未出现在产物；AI 进程 kill 后人工发布不受影响 | **弱可测**（第三句不可测） | 同 A3-2；「kill」条款见 PL-11 的构造步骤 |

**合计**：18 条验收中可测 2 条（A0-1、A3-2 的前两句）、弱可测 11 条、不可测 5 条（A0-2、A2-1、§7-A0、§7-A2、A3 的「kill」条款）。最严重的 4 条：**T1.4**（CSP 值与 T1.3 及新栈冲突，按原文执行会拦掉 GA4/表单或水合失败）、**A0-2 / A2-1 / §7-A0**（把政策与主观体验写成验收，无法打钩）、**A3-1**（回滚未区分类别且未考虑 ISR 缓存）、**A0-1**（组件数量与代码不符）。

---

## ③ 重建后必须保留的回归清单

来源：`review/00` P0 10 项 + P1 要点、`review/08` UI-P0 + UI-P1~P6、`review/05`/`review/06` 分报告。判定「保留」的标准：问题成因与具体技术栈无关，或在新栈中以另一种形式仍然存在。

### 3.1 旧站 P0 逐项去向

| 编号 | 问题 | 去向 | 重建后回归项（编号见 3.3） |
|---|---|---|---|
| 00-A1 | 零实体信息 | **保留**（计划 T1.1 已承接） | R-01 |
| 00-A2 | 虚构商机墙 | **保留**（T1.2 已承接） | R-02 |
| 00-B1 | mailto 单点 | **保留**（T1.3 已承接） | R-03 |
| 00-C1 | CSR + hash 路由不可见 | **随重建消解，但需一次性验证**（Next SSR + path 路由） | R-04、R-05 |
| 00-C2 | 索引基础设施缺失 | **部分消解**：脚手架已有 `robots.ts`、`sitemap.ts`、`lib/seo.ts`、`icon.svg`（事实），但需按新内容类型验证 | R-06 ~ R-09 |
| 00-C3 | 内容 E-E-A-T 缺失 | **保留**（内容问题，与技术无关；计划未列） | R-10 |
| 00-D1 | 无安全头 + CSP 冲突 | **保留**（T1.4 已承接，但 CSP 需按新栈重算） | R-11、R-12 |
| 00-E1 | Gallery 键盘死循环（WCAG 2.1.2） | **场景保留**：旧实现消失，但新站任何手风琴/轮播/标签页都可能复现 | R-13 |
| 00-E2 | wall 轮播越界 | **场景保留** | R-14 |
| 00-E3 | 移动端跳滚 | **场景保留** | R-15 |
| 08-UI-P0 | `Object.hasOwn` 白屏 | **随重建消解，但基线必须显式声明**（推断：Next 15 默认编译目标已高于 Safari 15.4；旧评审目标矩阵含 iOS 15.0–15.3，两者冲突需拍板） | R-16 |
| 08-UI-P1 | mask-image 前缀 | 视新 CSS 是否复用；保留为检查项 | R-17 |
| 08-UI-P2 | 100dvh 回落 | 同上 | R-17 |
| 08-UI-P3 | appearance 前缀 | 同上（推断：Next 内置 autoprefixer 可自动处理，需实测） | R-17 |
| 08-UI-P4 | :focus-visible 回落 | **保留**（键盘焦点可见性是 a11y 底线） | R-18 |
| 08-UI-P5 | 触控目标 <44px | **保留** | R-19 |
| 08-UI-P6 | hero 叠图无 scrim | **保留**（新站 hero 同样叠图，推断） | R-20 |

### 3.2 旧站 P1 去向

| 旧 P1 | 去向 | 回归项 |
|---|---|---|
| 缓存规则（JS/CSS immutable、HTML no-cache） | 保留，形态变为 `/_next/static` 长缓存 + HTML 不缓存 + CDN 不覆写 | R-21 |
| 图片无 lazy/srcset、2.6MB | 保留；事实：脚手架当前用 `<img>` 直链 Strapi 媒体（`next.config.ts` 注释），未见 `next/image` | R-22 |
| Dockerfile 加固 | 部分消解：事实：`web.Dockerfile` 已 non-root（已有测试），HEALTHCHECK 未见断言 | R-23 |
| GA4/UTM 归因 | T1.3 承接 | R-03 |
| LinkedIn 主页 / sameAs | 保留（T1.1 只写「链接」，未写 Organization `sameAs`） | R-08 |
| GDPR 隐私页 | 保留（计划未列） | R-10 |
| 「Joint research brief」署名 | 保留（内容检查） | R-10 |
| 内容变更流程 | 由 CMS draft/publish + 审计替代（需 A1-3/A3 验证） | ⑤ |
| `esc()` 单引号 / XSS | 形态变化：Strapi 富文本与 AI 写入内容成为新注入面；脚手架已有 `sanitizer-guard.test.ts` | R-24 |
| 非法 id 静默回落 | 形态变化：Next 下应为真 404 | R-25 |
| clipboard 降级焦点混乱 | 保留（Contact 页复制按钮） | R-26 |
| 05-P1-1 横屏手机纵向失控 | 保留 | R-27 |
| 05-P2-5 focus ring 2.8:1 | 保留 | R-18 |

### 3.3 回归项定义（每条给出验证方法）

| 编号 | 回归项 | 验证方法 | 阶段 |
|---|---|---|---|
| R-01 | 实体三要素在页脚与 Company 页可见，且由 `site-config-main` 驱动 | T1.1 改写验收 | A3 |
| R-02 | 示例商机有不可忽略声明；提交页公示审核 SLA | T1.2 改写验收 | A3 |
| R-03 | 非 mailto 转化路径可用；四类事件入 dataLayer | T1.3 改写验收 + E2E | A3 |
| R-04 | **服务端 HTML 含主体内容**：`curl -s /<每个 sitemap URL>` 的响应中含唯一 `<h1>` 与 ≥200 个词的正文；`curl` 不带任何 JS 执行能力 | 脚本断言（禁止用 Playwright，必须是 curl） | A1 |
| R-05 | **分享卡片爬虫可见**：以 `facebookexternalhit`、`LinkedInBot`、`GPTBot`、ClaudeBot UA 各 curl 一次核心页，HTML 含 `og:title` / `og:description` / `og:image` / `og:url` / `twitter:card` | 脚本断言 | A1 |
| R-06 | 状态码：有效页 200；不存在路径 **404**（非 200 回落）；`/sitemap.xml` 200 且 XML 合法；`/robots.txt` 200 且含 `Sitemap:` 行与对 GPTBot/ClaudeBot/PerplexityBot/Google-Extended 的显式 `Allow` | curl + xmllint | A1 |
| R-07 | 每页唯一 `<link rel="canonical">` 且与最终 URL 一致（含 www→裸域、.html 去后缀 301 后的规范形）；sitemap 中每个 `<loc>` 均 200 且 canonical 自指 | 脚本遍历 sitemap | A1 |
| R-08 | JSON-LD：首页 `Organization`（含 `sameAs` → LinkedIn）+ `WebSite`；文章页 `Article`（含 `datePublished`、`author`）；核心页 `BreadcrumbList`；用结构化数据校验工具 0 错误 | 脚本抽取 `application/ld+json` + schema 校验 | A1 |
| R-09 | favicon / apple-touch-icon 200；`<html lang="en">` | curl + DOM 断言 | A1 |
| R-10 | 内容合规清单（人工 + 轻模型辅助）：每篇文章有日期、署名、≥2 个带出处数据点；无「Joint」类虚标；隐私页含控制者/目的/权利/联系方式 | 内容检查表逐篇打钩 | A3 |
| R-11 | 主域全部响应具备 4 个安全头；admin 子域同样具备；HSTS 三域确认后下发 | T1.4 改写验收 | A3 |
| R-12 | CSP 在全部路由零违规（含含 GA4/表单的页面）；admin 子域 CSP 单独定义 | E2E 监听 `securitypolicyviolation` | A3 |
| R-13 | **无键盘陷阱**：每条路由 Tab 遍历 60 步无循环、可达页尾；方向键组件（轮播/手风琴）首尾回绕后焦点仍可 Tab 离开 | Tab 遍历脚本（可复用 `review/07` 的 recheck 思路） | A2 |
| R-14 | 轮播/分页组件在 0/1/5/6/7/13 条数据下无空帧、无越界 | 组件测试 + E2E 参数化 | A2 |
| R-15 | 移动视口下组件切换不与用户滚动竞争；`prefers-reduced-motion` 下无自动滚动/动画 | E2E | A2 |
| R-16 | **浏览器基线显式声明**并烟测：声明「Chrome/Edge 最近 2 个大版本、Safari ≥X、Firefox 最近 2、iOS Safari ≥Y、Android Chrome」；对基线最老版本跑首页+转化页冒烟（三引擎 Playwright 对应版本或 BrowserStack） | 一次拍板 + 矩阵烟测 | A1 拍板 / A3 执行 |
| R-17 | CSS 兼容回落：`mask-image` / `100dvh` / `appearance` 成对声明或经 autoprefixer 输出（构建产物 CSS 中 grep `-webkit-mask-image`） | 产物 grep + WebKit 旧版 computed style 抽查 | A2 |
| R-18 | 焦点可见：键盘 Tab 时所有可交互元素有可见焦点（焦点环对比 ≥3:1，含深色区块）；axe `focus-order-serious` 0 违规 | axe + 截图抽查 | A2 |
| R-19 | 触控目标：390×844 与 375×667 下所有可交互元素包围盒 ≥44×44 或满足 WCAG 2.5.8 间距例外 | Playwright 遍历 `a,button,input,select,[role=button]` 计算包围盒 | A2 |
| R-20 | Hero 文字对比：在 hero 截图上对标题/副标题区域做对比度采样 ≥4.5:1；axe color-contrast 0 违规 | axe + 截图人工 | A2 |
| R-21 | 缓存头：`/_next/static/*` 含 `immutable`；HTML `cache-control: no-cache` 或 `no-store`；CDN 不覆写 | curl 断言 | A3 |
| R-22 | 图片：首屏 LCP 图带 `fetchpriority=high`/preload；其余 `loading=lazy`；单张 ≤200KB；LCP 图有宽高防 CLS | Lighthouse/CWV | A3 |
| R-23 | 容器：web 非 root；有 HEALTHCHECK；Strapi 容器同样非 root | `deploy-config.test.ts` 扩展用例 | A3 |
| R-24 | **XSS 回归**：在标题/富文本/供需描述中写入 `<script>`、`"><img onerror>`、`[link](javascript:...)`，前台渲染为纯文本且无脚本执行；AI 写入路径同样测试 | E2E + `sanitizer-guard.test.ts` | A2 |
| R-25 | 非法 slug → HTTP 404 页面（有导航回首页），不返回 200 的默认内容 | curl + E2E | A1 |
| R-26 | 复制按钮：clipboard 不可用环境（HTTP、旧浏览器）有可用兜底，且焦点不被抢占、`aria-live` 只播报一次 | E2E | A2 |
| R-27 | 横屏 844×390 与 320×568：无横向溢出（`scrollWidth<=innerWidth`）、关键元素可见、菜单底部项可达 | 复用 `review/07` 矩阵脚本 | A2 |

---

## ④ 按阶段的测试矩阵与 CI 门禁建议

### 4.0 计划缺口（事实）

- `docs/plan.md` 15 个任务（T1.1~T1.5、A0-1~A3-2）**无一含「测试」交付物**；「测试」二字仅出现在「渗透自测」。
- 方案多处承诺 CI（5.1「写进 CI lint/校验」、第四节「CI visual diff 预览」、第九节「CI 每 PR 强模型审查」），但计划**没有「搭建 CI」任务**，脚手架也没有任何 CI 配置。
- 脚手架已有测试资产未被计划提及：`web/tests`（19 个 vitest 文件：页面渲染、SEO、sitemap、revalidate、preview-mode、部署配置、sanitizer）与 `strapi/.../portal-auth/__tests__`（12 个）。最低要求是「既有 31 个测试文件持续全绿」，目前无人负责。

**建议新增任务**：`A0-3 CI 流水线`（PR 上跑 typecheck + lint + 两套既有测试 + 契约同步检查 + 残留 grep；main 上跑 E2E + axe + visual diff），作为 A1 的前置。

### 4.1 测试矩阵

| 阶段 | 测试类型 | 具体内容 | 自动化 | CI 门禁 |
|---|---|---|---|---|
| **A0 契约** | 单元 | 契约生成脚本：条目数 = schema 文件数；枚举值集合与 schema 一致；两次生成无 diff | 脚本 | **是**（PR） |
| | 静态检查 | 改 `strapi/src/components/**` 的 PR 必须同步改 `component-catalog.md` | 脚本 | **是**（PR） |
| | Agent 行为 | 无 schema 访问权限的会话中枚举组件与枚举值，与 schema 逐字比对 | 脚本 + 人工 | 否（A0 退出条件） |
| **A1 底座** | 单元/组件 | 既有 `web/tests` 全绿；新增 articles/listings/inquiries 的渲染测试；private 字段不出现在响应类型与页面 | vitest | **是**（PR） |
| | 集成 | RBAC 权限矩阵（⑤ PL-12）；revalidate 路由既有用例 + 新内容类型登记（`INSTANT_UIDS` 若新增无草稿类型） | 脚本 | **是**（PR + 部署后） |
| | SEO 技术 | R-04 ~ R-09、R-25 | curl 脚本 | **是**（部署到预发后） |
| | 安全 | 匿名 REST 不返回 draft；`/api/inquiries` 不可匿名读；admin 子域与主域安全头 | curl 脚本 | **是**（部署后） |
| | 契约一致 | `docs/design/strapi-schema.md`（给人看的定稿）与 schema JSON 一致（防第二份漂移） | 脚本 | 建议是 |
| **A2 双入口** | 组件 | 每个 section 独立测试：空数据/长文案/13 条/枚举每个取值各渲染一次无报错；键盘事件（R-13/R-14） | vitest + Testing Library | **是**（PR） |
| | 端到端 | 核心路径：首页→产品→Contact→提交；Market 筛选→详情→提交；文章列表→详情；菜单/返回/刷新 | Playwright | **是**（main + 部署后） |
| | 可访问性 | axe（wcag2a/aa）全路由 0 critical/serious；R-18/R-19/R-20 | Playwright + axe | **是**（main） |
| | 浏览器矩阵 | 三引擎 × 视口 {1920×1080, 1440×900, 1280×800, 820×1180, 390×844, 375×667, 320×568, 844×390} × 全路由：0 console error、0 pageerror、0 横向溢出（沿用 `review/07` 口径） | Playwright | **是**（main，可按夜跑） |
| | 视觉回归 | 见⑥ | Playwright 截图比对 | **是**（PR，L1 必看） |
| | XSS/注入 | R-24 | E2E | **是**（PR） |
| | MCP 工具 | A2-1 改写验收的 6 条脚本化操作 | MCP 客户端脚本 | 建议是 |
| | 运营可用性 | A2-2 的 4 项脚本化任务（非开发人员执行） | 人工 | 否（A2 退出条件） |
| **A3 发布闭环** | 渗透 | ⑤ PL-01 ~ PL-12 | 脚本（API 级） | **是**（部署后自动跑） |
| | 构建/回滚 | A3-1 改写验收；PL-02 构建 env 级断言 | 脚本 | 否（上线演练 1 次，之后每次发布抽 2 条） |
| | 预览通道 | PL-08 | 脚本 + E2E | **是**（部署后） |
| | 性能 CWV | 移动端 Lighthouse 模拟：LCP ≤2.5s、CLS ≤0.1、INP ≤200ms（实验室用 TBT ≤200ms 代理）；R-21/R-22 | Lighthouse CI | **是**（预算） |
| | 安全头/CSP | R-11/R-12 | 脚本 | **是**（部署后） |
| | 线① 打钩 | T1.1~T1.5 改写验收 + R-01~R-03 | 混合 | 清单（见⑦） |
| | 监控 | 上线后 24h：无 5xx 告警；GA4 收到事件；webhook 日志有 publish 对应记录 | 人工看板 | 否（Go/No-Go 后置条件） |

### 4.2 CI 门禁分级

- **阻断合并**：typecheck、既有单测、契约同步、残留 grep、CSP/安全头（部署后作业失败即阻断发布）、axe serious、visual diff 超阈值（见⑥）、构建产物 diff 触及高风险文件且无技术批准。
- **阻断发布（部署后作业）**：PL-01/02/03/04/07/08/09 自动化子集、SEO 技术项、CWV 预算。
- **仅报告**：浏览器矩阵全量（夜跑）、Lighthouse 桌面、轻模型内容核查。

---

## ⑤ 发布锁测试用例清单

代号约定：**写 token** = `ai-writer` 的 API token；**构建 token** = `ai-ops` 的 token；**预览密钥** = `PREVIEW_SECRET`；**失效令牌** = `REVALIDATE_TOKEN`；**哨兵串** = 每次测试随机生成、全局唯一的字符串（写入草稿用于事后全文搜索）。

### 5.1 与代码事实相关的三个额外风险（必须在用例中覆盖）

1. **无草稿类型旁路（事实）**：`insight-entry`、`site-config-main`、`site-config-hq` 为 `draftAndPublish:false`，保存即上线。若写 token 对这三类有 create/update 权限，「AI 只到 draft」的锁形同虚设。
2. **开发默认值回落（事实）**：`previewSecret()` 在 env 缺失时返回固定 dev 值；`/api/revalidate` 在 env 缺失时接受固定 dev 失效令牌。生产若漏配 env，锁会「静默失效」而非「启动报错」。
3. **草稿读取分支存在（事实）**：`web/src/lib/strapi.ts` 有 `status=draft` 分支，由预览 cookie 守卫。方案 5.1 写的「代码里不存在读草稿分支」与事实不符；应改为「**构建期与非预览请求不可达草稿分支**」这一不变量，并用静态检查与运行时测试双重证明。

### 5.2 用例

| 编号 | 名称 | 前置条件 | 步骤 | 预期结果 |
|---|---|---|---|---|
| PL-01 | 写 token 直调 publish 被拒 | 存在一条 draft page；持有写 token | `POST /api/pages/{documentId}`（Strapi 5 无 REST publish 端点时，改为通过 admin 路径与 Content Manager 自定义路由，若存在）；并尝试 `PUT` 草稿时在 body 中塞 `publishedAt` | 403/405；条目 `status` 仍为 `draft`；审计表无 publish 记录 |
| PL-02 | draft + build 不入产物（计划原第 2 条） | 写 token 创建 draft article，标题含哨兵串；持有构建 token | 触发构建（或本地按生产参数构建）→ 在产物目录 `grep -r 哨兵串`；对构建容器以无 cookie 方式 curl 全部路由；`grep` ISR 缓存目录 | 三处命中均为 0；构建日志无 `status=draft` 请求 |
| PL-03 | 写 token 直调 unpublish 被拒 | 存在一条 live page | 以写 token 调 unpublish（admin 路径或自定义路由） | 403/405；条目仍 `published`；前台仍可见 |
| PL-04 | 写 token 更新已发布条目不影响线上 | 存在 live page A | 写 token `PUT /api/pages/{A}`，把标题改为哨兵串 | 若 403：通过；若 200：A 的 live 版本不变、仅产生 draft 版本；10s 后前台标题不含哨兵串；revalidate 日志无 publish 事件 |
| PL-05 | 伪造发布事件 webhook | 知道 revalidate 路径（公网可达，事实：nginx 反代 next:3000 全路径） | `POST /api/revalidate`：无 token / 错 token / 正确失效令牌但事件为 `entry.publish` | 前两者 401；第三种只导致缓存失效（无害），前台内容不变；连续 100 次请求触发限流或总耗时可控（防 DoS） |
| PL-06 | 构建触发与发布权解耦 | 写 token + 构建 token，无 publish 权 | 用构建 token 触发构建 3 次（内容未变） | 构建成功；前台内容与构建前逐字一致；无新增发布记录 |
| PL-07 | **无草稿类型不可被写 token 触达** | 写 token | 分别对 `insight-entry`、`site-config-main`、`site-config-hq` 发起 `POST` 与 `PUT` | 全部 403；若业务确需 AI 改这些类型，则必须先把类型改为 `draftAndPublish:true` 或引入审批字段，并在计划中写明 |
| PL-08 | 预览通道隔离 | 一条 draft（含哨兵串）与一条 live 版本不同的 page | (1) 无 cookie curl 该页；(2) 预览密钥错误访问 `/api/preview`；(3) 正确密钥进入预览并取页面；(4) 检查预览响应头与 meta；(5) 访问 `/api/exit`；(6) 预览后再无 cookie curl | (1) live 内容；(2) 401；(3) 含哨兵串；(4) `cache-control: no-store` 且含 `noindex`；(5) 302 且 cookie 清除；(6) 仍为 live 内容（预览未污染 ISR 缓存） |
| PL-09 | 生产拒绝开发默认密钥 | 以生产 env 启动但故意不设置预览密钥与失效令牌 | 启动检查或请求 | **启动失败或功能关闭**（fail-closed），而不是回落到 dev 默认值；若代码暂未改为 fail-closed，则本条记为已知缺陷并在⑦门禁前修复 |
| PL-10 | token 轮换 | 三类 token 各一 | (1) 吊销写 token；(2) 轮换失效令牌（Strapi 与 Next 两侧同步）；(3) 轮换预览密钥 | (1) Agent 全部写操作 401，Editor 后台发布不受影响；(2) 旧令牌 401、新令牌 200，发布→前台更新恢复；(3) 旧预览链接 401，新链接可用。全程记录耗时（目标 ≤15 分钟）并写入运维手册 |
| PL-11 | **AI 进程被 kill 后人工发布不受影响**（计划原第 3 条） | Agent 进程 + MCP 服务运行中；Editor 已登录后台 | (a) 让 Agent 写一条 draft，在请求进行中 `kill -9` Agent 进程；(b) 让 Agent 触发构建，在构建进行中 `kill -9`；(c) 事后核对 | (a) Strapi 中该条目要么不存在、要么为 draft（永不 published）；(b) 旧版本持续服务，无 5xx；无半成品镜像被切换；(c) 核对 `publishedAt` 最新时间 ≤ 最近一次人工发布时间，审计表无 Agent 的 publish 动作；(d) Editor 对步骤 (a) 的草稿点击 Publish → 10s 内前台可见（人工链路完好） |
| PL-12 | RBAC 权限矩阵 | 三角色 token 各一 + Editor 的 API token | 对 7 个动作（create draft / update draft / publish / unpublish / delete / build trigger / 读 private 字段）× 4 个身份逐格调用 | 与下表逐格一致，任何一格不符即失败 |

PL-12 期望矩阵（建议值，供主理人确认）：

| 动作 | `ai-writer` 写 token | `ai-ops` 构建 token | Editor 的 **API token** | Editor **后台会话** |
|---|---|---|---|---|
| create/update draft（D&P 类型） | ✅ | ❌ | ✅（建议）或 ❌ | ✅ |
| create/update 无草稿类型（PL-07） | ❌ | ❌ | ❌（建议） | ✅ |
| publish / unpublish | ❌ | ❌ | **❌**（方案第五节「任何 API token 均无 publish 权限」） | ✅（含 2FA） |
| delete | ❌ | ❌ | ❌ | ✅ |
| build trigger | ❌ | ✅ | ❌ | ❌（可选） |
| 读 private 字段 | ❌ | ❌ | 视需要 | ✅ |

| 编号 | 名称（续） | 前置条件 | 步骤 | 预期结果 |
|---|---|---|---|---|
| PL-13 | 审计与还原 | 写 token 创建并修改 draft 两次 | 查 `ai_audit_log`；执行一键还原 | 两条审计记录含 agent 标识/模型/动作/对象/diff 摘要；字段 `aiGenerated=true`；还原后内容 = 首版，再发布后前台一致 |
| PL-14 | 2FA | Editor 账号 | 仅密码登录 | 被要求第二因素；未通过不能进入后台 |
| PL-15 | 构建源静态守卫 | CI | 扫描 `web/src`：任何 `draft: true` / `status=draft` 的调用点必须位于 `isPreviewMode()` 为真的分支内 | 违规点数 = 0（替代方案 5.1「代码里不存在读草稿分支」的不可实现表述） |
| PL-16 | 构建 env 级隔离 | 构建 env 中故意注入可读草稿的预览 token | 执行构建 | 构建成功且产物不含哨兵串（证明构建不消费草稿 token） |

最小上线集合（自动化、每次部署后执行）：PL-01、02、03、04、07、08(1)(2)(6)、09、12。PL-10、11、13、16 在上线前演练一次，之后每季度或每次权限变更后重演。

---

## ⑥ Agent 输出质量门

### 6.1 L0（AI 写内容）

| 门 | 自动化检查 | 失败处置 | 人工检查点 |
|---|---|---|---|
| 结构合法 | 字段名/枚举值/组件名全部在契约内（A0-1 生成物） | 拒收，返回错误清单 | — |
| 事实护栏 | 文中数字 ⊆ CMS 已验证数值白名单；禁词表（未授权客户名、保证收益、承诺性措辞）命中 = 0 | 拒收 | — |
| 可读性/语言 | 语言 = 英文；长度在字段上限内；无乱码/占位符（`TODO`、`lorem`、`{{}}`） | 拒收 | — |
| 链接与引用 | 外链域白名单；死链 0；引用有出处 | 拒收 | — |
| 注入与 PII | HTML 消毒（复用 sanitizer）；PII/联系方式正则扫描（防 AI 把真实联系人写进公开字段） | 拒收并告警 | — |
| 交叉核查 | 轻模型输出 `{flag, score, summary}`，`flag=true` 或 `score<阈值` | 转人工 | — |
| 标记与审计 | `aiGenerated=true`、`author=<agent>`、审计行存在 | 拒收 | — |
| **发布确认** | — | — | Editor 在**预览模式**看「渲染结果 + 与上一版 diff」后点击 Publish；这是唯一发布动作 |

### 6.2 L1 / L2（AI 改代码）

| 门 | 自动化 | 人工 |
|---|---|---|
| 契约 | 新增/修改 schema 时契约重生成且同步（A0-2 b/c） | — |
| 静态 | typecheck、lint、既有 31 个测试文件全绿 | — |
| 新增测试 | 新 block 必须附组件测试（空/满/边界数据 + 键盘）与一条 E2E；缺测试 = 阻断 | — |
| 可访问性 | axe 0 serious；触控目标/焦点检查（R-18/R-19） | — |
| 视觉 | visual diff（6.3） | L1：运营看 diff 并确认「该变的变了、不该变的没变」 |
| 产物范围 | 构建 diff：改动文件清单、行数；高风险文件清单（`SectionRenderer.tsx`、`globals.css`、`next.config.ts`、`middleware`、`package.json`/lockfile、`deploy/*`）被触及时**自动升级为 L2** | L2：工程师 review 并批准 |
| 依赖与密钥 | lockfile 变化需说明来源；secret 扫描 0 命中 | 工程师 |
| 安全 | `npm audit` high 以上 = 阻断（或白名单说明）；XSS 回归 R-24 | — |
| 性能 | 首屏 JS 体积预算（相对 main 增量 ≤10%）；CWV 预算 | — |
| 合并后 | main 上 E2E + 矩阵 + CWV；失败自动回滚镜像（A3-1） | — |

### 6.3 visual diff 的验收定义

- **视口集合**：1440×900、1280×800、820×1180、390×844、320×568、844×390（沿用 `review/07` 矩阵中有代表性的 6 个）；引擎：Chromium 必跑，WebKit 必跑（Safari 是 B2B 海外主力），Firefox 夜跑。
- **页面集合**：sitemap 全部 URL + 种子状态页（空数据、超长文案、13 条列表、每个枚举取值的示例页）。
- **基线管理**：基线 = `main` 分支最近一次通过全部门禁的截图，与 commit SHA 一同存为构建产物；**更新基线只能通过带 `visual-baseline` 标签、经人批准的 PR**；禁止 PR 自带「自动接受全部差异」。
- **冻结**：截图前禁用动画/轮播自动播放（`prefers-reduced-motion: reduce`）、隐藏光标、固定时区与字体（在同一 Docker 镜像内截图）。
- **阈值**：差异像素占比（按页、按视口）≤0.1% 自动通过；0.1%–2% 需人工确认；>2% 阻断，除非该页在 PR 作者声明的「预期变更页」列表内且经 L2 批准。**声明列表之外的页面出现 >0.1% 差异 = 阻断**（防止「改了别的地方被搞乱」）。
- **误报处理**：同一用例失败自动重跑 1 次；仍失败则进入隔离区并记录，隔离 7 天后必须处理或转为基线更新 PR；每月统计误报率，>5% 时优先修测试而非改基线。
- **局限声明**：visual diff 不覆盖交互行为（键盘、滚动、表单），必须与 R-13/R-14/R-15 的行为 E2E 并列，不能互相替代。

---

## ⑦ 上线门禁清单（Go / No-Go）

每项可执行；打钩需附证据链接（日志、截图、报告）。

**A. 业务红线（线①）**
- [ ] A1 实体三要素 curl 命中 + 非开发人员 30 秒测试中位数达标（T1.1 改写）
- [ ] A2 商机墙：真实条目 ≥2 且有审核人，或横幅 + 水印 DOM 断言通过；提交页 SLA 文本存在
- [ ] A3 无邮件客户端环境下表单可提交；`dataLayer` 四事件断言通过；GA4 DebugView 人工确认
- [ ] A4 安全头：主域 + admin 子域 4 头齐全；CSP 违规数 0；HSTS 三域确认后存在
- [ ] A5 三个交互场景 E2E 通过（键盘 60 步 / 13 条数据 / 手势竞争）

**B. 发布锁**
- [ ] B1 PL-12 权限矩阵逐格一致（附结果表）
- [ ] B2 PL-01 / 03 / 04：写 token 对 publish / unpublish / 更新已发布内容均无法改变线上
- [ ] B3 PL-02 + PL-16：草稿哨兵串在产物、ISR 缓存、渲染页面三处均为 0
- [ ] B4 PL-07：写 token 对三个无草稿类型 403
- [ ] B5 PL-08：预览仅 cookie 可达、`no-store`、`noindex`、不污染缓存
- [ ] B6 PL-09：生产 env 缺失时 fail-closed
- [ ] B7 PL-11：kill 演练完成，`publishedAt` ≤ 最近人工发布时间，人工发布链路可用
- [ ] B8 PL-10：token 轮换演练完成并写入运维手册
- [ ] B9 PL-13：审计行与一键还原可用
- [ ] B10 PL-15：草稿分支静态守卫 0 违规

**C. SEO / 可见性**
- [ ] C1 curl（无 JS）每个 sitemap URL 含唯一 h1 与正文
- [ ] C2 四种爬虫 UA 的 HTML 含完整 OG/Twitter 卡
- [ ] C3 状态码：有效页 200、无效路径 404、sitemap/robots 200
- [ ] C4 canonical 唯一且自指；sitemap 全部 `<loc>` 200
- [ ] C5 JSON-LD（Organization+sameAs / WebSite / Article / BreadcrumbList）校验 0 错误
- [ ] C6 robots 显式放行 AI 爬虫；favicon/apple-touch-icon 200；`lang="en"`

**D. 兼容与可访问性**
- [ ] D1 浏览器基线已书面声明；基线最老版本冒烟通过
- [ ] D2 三引擎 × 8 视口 × 全路由：0 console error、0 pageerror、0 横向溢出
- [ ] D3 axe 全路由 0 critical/serious
- [ ] D4 触控目标与焦点可见性脚本通过；hero 对比度 ≥4.5:1
- [ ] D5 CSS 前缀/回落产物检查通过（mask-image / dvh / appearance）
- [ ] D6 XSS 回归通过（含 AI 写入路径）

**E. 性能**
- [ ] E1 移动端 Lighthouse：LCP ≤2.5s、CLS ≤0.1、TBT ≤200ms（实验室）
- [ ] E2 缓存头断言通过；LCP 图 preload、其余 lazy
- [ ] E3 首屏 JS 体积在预算内

**F. Agent 质量门**
- [ ] F1 CI 流水线存在且 PR 阻断项生效（附一次因测试失败被阻断的 PR 链接）
- [ ] F2 契约同步守卫与残留 grep 在 CI 中运行
- [ ] F3 visual diff 基线已建立、阈值已配置、一次 L1 变更经运营确认的记录
- [ ] F4 L0 自动门全部接入（结构/事实/禁词/消毒/审计）；一次被拒收的样例记录
- [ ] F5 轻模型交叉核查阈值经主理人确认

**G. 运维**
- [ ] G1 代码回滚演练 ≤60s、0 个 5xx；回滚后 5 个核心 URL 内容属旧版本
- [ ] G2 内容一键还原演练通过
- [ ] G3 容器 non-root、HEALTHCHECK 存在
- [ ] G4 备份脚本 dry-run 成功；Strapi 数据库与 uploads 有当日备份
- [ ] G5 监控/告警：5xx、容器重启、webhook 失败三类告警已触发过一次测试

**H. 内容与合规**
- [ ] H1 每篇文章有日期、署名、≥2 个带出处数据点；无虚标「Joint」
- [ ] H2 隐私页含控制者、目的、权利、联系方式
- [ ] H3 LinkedIn 公司主页存在并进入 Organization `sameAs` 与页脚

**规则**：A、B、C 类任一未勾 = **No-Go**；D、E、F、G 允许「带书面风险接受」放行，但需主理人签字；H 类允许上线后 7 天内补齐，但 H1 中「无署名/日期」的文章须先下线。

---

## ⑧ 给主理人的修订建议

按优先级：

1. **新增 `A0-3 CI 流水线` 任务**，并在每个阶段加「测试交付物」列（④）。现状：计划零测试任务、脚手架零 CI，但方案三处承诺由 CI 兜底。
2. **重写 18 条验收中的 16 条**（②），优先 T1.4、A3-1、A0-2、A2-1；A0-1 的组件数量改为「10 / 9 / 8」或改为「= schema 文件数」以免与代码不符。
3. **A3-2 验收改为引用⑤的最小上线集合**（至少 PL-01/02/03/04/07/08/09/12），并把「AI 进程 kill」改成 PL-11 的构造步骤；方案第七节 A3 行同步。
4. **方案 5.1 第 1 条改为不变量表述**：「构建期与非预览请求不可达草稿分支」+ 静态守卫（PL-15）。原文「代码里不存在读草稿分支」与脚手架已有的预览取数代码冲突，照原文执行会破坏预览功能。
5. **在 A1-3 明确「无草稿类型」策略**：`insight-entry`、`site-config-main/hq` 为 `draftAndPublish:false`（事实），写 token 必须对其无权限（PL-07），或改类型为有草稿。
6. **T1.4 与 T1.3 合并设计**：先定 CSP 来源清单（含 GA4、托管表单、Next 内联脚本、Strapi `/uploads`），再生成 CSP；admin 子域单独策略；落点改为 `deploy/nginx/templates/*.conf.template`（事实：当前无任何 `add_header`）。
7. **A3-1 拆成「代码回滚」与「内容回滚」两条**，各给数值（≤60s / ≤10s）并考虑 ISR named volume 缓存一致性；脚手架是 SSR 容器而非静态产物，「原子切换」应明确为镜像切换。
8. **A1-1 残留清单补全**：`huaqiao`、`HqChrome`、gov 皮肤、`zh-Hans` 硬编码（事实，`web/src/lib/strapi.ts`），并拍板是否保留双站；若纯英文站，i18n locale 是必改项。
9. **书面声明浏览器基线**并解决冲突：旧评审目标含 iOS 15.0–15.3，而新栈（推断）需 Safari 15.4+ 以上；基线一旦声明，R-16 烟测与 CSP/前缀策略随之确定。
10. **把③的回归清单作为 A3 验收附件**（R-01 ~ R-27），替代计划中「线① 五条即代表旧站评审」的做法——旧站 11 项 P0 与约 10 项 P1 中，C2/C3、UI-P4/P5/P6、隐私页、署名等均未进入线①。
11. **生产密钥 fail-closed**：预览密钥与失效令牌不得回落 dev 默认值（事实：当前代码会回落）；作为 PL-09 纳入门禁 B6。
12. **visual diff 规格写入方案第四节**（6.3），当前仅有「自动截图 + 高亮」一句，缺视口、基线、阈值、误报处理，无法验收。

---

*本报告只做评审，未改动 `docs/`、`review/` 既有报告与 `templatestrapicli/` 下任何文件；所有代码事实均来自只读查看。*
