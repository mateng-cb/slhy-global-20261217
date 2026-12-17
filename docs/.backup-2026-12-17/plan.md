# 执行计划 · Token Ocean 门户重建与 AI Agent 平台

2026-12-17 ｜ 交付总监 · 齐活林 ｜ 状态：正式执行口径（本文件自洽，不引用过程文档）

> 本文件是**可执行任务清单**，每一条任务给出交付物与验收标准。方案背景与架构定论见 `docs/aiagent-platform.md`。两条工作线并行：**线① 业务红线整改**（与技术栈无关，任何路径都必办）+ **线② 平台重建**（脚手架 + Agent 全管）。

---

## 〇、落地路径与总排期

**主路径：基于自研脚手架 `templatestrapicli`（Next 15 + Strapi 5）重建站点，同时落地「可视化编辑 + Agent 全管」双入口。**

| 阶段 | 内容 | 目标窗口 |
|---|---|---|
| P0 | 业务红线整改（信任/商誉/转化/安全/代码缺陷） | 任何对外暴露前 |
| A0 | 组件契约层（Agent 感知组件的地基） | 与 A1 并行，先于 Agent 写代码 |
| A1 | 底座复用 + 内容建模 | 平台可用 |
| A2 | 双入口（MCP 工具 + 运营拖拽） | Agent 全管可用 |
| A3 | 发布闭环 + 渗透自测 | 上线前 |
| B | 后期扩展（SSO/检索/推荐） | 预留，不现在做 |

---

## 线① 业务红线整改（P0，任何路径必办，与技术栈无关）

> 以下问题来自对旧站的评审，**不随技术栈迁移而消失**，必须在新站验收时逐条打钩。

### T1.1 公司实体与信任信息（原 P0：零实体）

- **交付**：页脚 + company 页补全——法律实体全称（含 "Pte. Ltd." 等主体后缀）、注册地/办公地、联系电话或在线会议预约入口、团队/顾问简介、LinkedIn 公司主页链接。
- **验收**：任意访客在 30 秒内能找到「谁在运营、如何联系、是否可信」三要素；实体信息在 Strapi `site-config-main` 集中配置，非散落代码。

### T1.2 商机墙真实性（原 P0：虚构商机墙误认风险）

- **交付**：上线前将示例 listings 替换为 2-3 条真实审核通过的供需，或在首页 + Market 页顶部加不可忽略的 EXAMPLE 声明横幅 + 条目打 EXAMPLE 水印；`/market/submit` 页公示人工审核 SLA（谁审、多久回复、拒绝标准）。
- **验收**：无任何访客会把示例当真实商机；审核 SLA 在提交页可见。

### T1.3 转化通道去 mailto 单点（原 P0：mailto 唯一 + 零追踪）

- **交付**：并存非 mailto 通道（托管表单服务 Formspree 或等价），Contact 页固定展示邮箱 + 复制按钮 + WhatsApp/LinkedIn/Calendly 替代联系方式；接入 GA4 + 事件埋点（`cta_click` / `mailto_click` / `copy_click` / `form_submit`）。
- **验收**：邮件客户端缺失的访客仍有可用转化路径；GA4 能收到表单/CTA 事件。

### T1.4 安全响应头 + CSP（原 P0：无安全头 + CSP 硬冲突）

- **交付**：nginx 一套下发 `CSP(default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none')` + `X-Content-Type-Options: nosniff` + `X-Frame-Options: DENY` + `Referrer-Policy: no-referrer`；HSTS 在确认全站 HTTPS 后下发。
- **验收**：`curl -I` 逐头核验；CSP 下页面无资源被拦（img-src 显式含 data: 规避位图引用冲突）。

### T1.5 代码缺陷回归（原 P0：3 个真实 Bug）

- **交付**：Gallery 键盘死循环（方向键回绕改用 `prod.length` + 对 inert 面板按钮做 roving tabindex）、wall 轮播越界（`offset+6>=len` 时归零）、移动端 530ms 跳滚（延迟降至 ≤300ms 或改 scroll-margin-top）——在新实现中一并修正。
- **验收**：三个场景回归通过，键盘可离开首屏、非 6 倍数 listings 不再空屏、移动端无手势竞争。

---

## 线② 平台重建（脚手架 + Agent 全管）

### A0 · 组件契约层（地基）

| 任务 | 交付 | 验收 |
|---|---|---|
| A0-1 契约生成 | 脚本扫描 `strapi/src/components/**/*.json`，产出 `docs/agents/component-catalog.md`（每个组件的 `__component` 名、字段树、变体枚举、取值约束、用法示例） | 契约能枚举全部 10 section + 9 element + 9 shared |
| A0-2 硬规则 | `CLAUDE.md` / `docs/agents/domain.md` 写入「改代码/写内容前先读契约；改 schema 后重生成契约并同步提交」 | 未读契约的产出视为幻觉 |

### A1 · 底座复用 + 内容建模

| 任务 | 交付 | 验收 |
|---|---|---|
| A1-1 业务净化改造 | 按 site 枚举/路由/皮肤清单改造脚手架（替换占位站名/域名/文案/图片为真实业务） | 无任何 "示例站点/example.com" 残留 |
| A1-2 内容建模 | articles / listings / inquiries 对齐已有 CT 与组件；`private` 字段标记（真实联系人/底价） | 后台可编辑三类内容；private 字段 REST 层不下发 |
| A1-3 RBAC + 登录 + webhook | 三角色（`ai-writer`/`Editor`/`ai-ops`）+ 登录 + revalidate webhook | 登录进后台；draft/publish 可用；发布触发 revalidate |

### A2 · 双入口

| 任务 | 交付 | 验收 |
|---|---|---|
| A2-1 MCP 工具层 | 读/写草稿、审供需、`list_components` 工具 | 高频操作对话化完成 |
| A2-2 运营后台 | Dynamic Zone 拖拽拼块可用 | 运营无技术完成布局日常变更 |

### A3 · 发布闭环 + 渗透自测

| 任务 | 交付 | 验收 |
|---|---|---|
| A3-1 构建 + 原子发布 | Next 构建 + 原子切换 + 人审卡点 | 发布可秒级回滚 |
| A3-2 发布锁渗透自测 | 写 token 直调 publish → 403；写 draft + 触发 build → 断言 draft 未入产物 | 两条全过；AI 进程 kill 后人工发布不受影响 |

---

## 阶段 B · 后期扩展（预留，不现在实现）

| 能力 | 预留接口 |
|---|---|
| SSO | 脚手架内置 OIDC/Logto（默认关闭），启用即可 |
| 全文检索 | 外接 Meilisearch，预留数据同步钩子 |
| 内容推荐 | 预留埋点 + 标签字段 |

---

## 依赖关系与关键路径

```
线①（红线整改）──────────────── 可与线②并行，A3 前必须全部完成
A0（组件契约）──┐
                ├─→ A1（底座）──→ A2（双入口）──→ A3（发布闭环）
T1.1~T1.5（红线）──────────────────────────┘（A3 验收时打钩）
```

- **关键路径**：A0 → A1 → A2 → A3（A0 先于任何「Agent 写代码」动作，否则 Agent 会凭空发明组件）。
- **红线并行**：线① 不阻塞线② 启动，但 A3「上线」前提是线① 全部打钩。

---

## 风险与待定

| 风险 | 等级 | 缓解 |
|---|---|---|
| 脚手架业务净化改造工作量未知 | 待定 | A1-1 单独排期评估，不并入 A1 其他任务 |
| Agent 改代码质量（L1/L2） | 中 | L1 靠 visual diff、L2 强制技术复核 |
| CI 每 PR 强模型审查成本 | 中 | 审查 token 并入预算口径 |
| 运营对双入口认知 | 低 | 一次培训：可视化编辑与 Agent 并列，按需选 |
