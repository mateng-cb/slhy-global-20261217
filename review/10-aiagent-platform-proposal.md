# 10 · AI Agent 原生运营与开发平台方案（v3 · 定稿版）

2026-12-17 ｜ 交付总监 · 齐活林 ｜ 本版在 v2 基础上吸收架构审查意见三条：①「Agent 改代码」按 L0/L1/L2 风险分层，技术介入降为低频例外；②补「draft + build」发布锁绕过洞，A3 验收改两条；③/ wall 实时墙落定为 Next 运行时 fetch。旧 10 号方案（「CMS 扩展 AI 能力」为骨架）已作废。

> **本方案的北极星只有一句话**：开发、运营、内容发布，全部依托 AI Agent。技术选型、架构、分期，全部由这个目标倒推得出，而非从某个 CMS 或框架出发。

---

## 零、需求方目标（原话对齐，非技术语言）

1. **开发、运营、内容发布，全部依托 AI Agent**；
2. **改首页、改内容、改布局、加 block，Agent 直接做，不需要技术介入，运营也能改**（改布局 = Agent 改代码，非拖拽编排）；
3. **本地用 AI Agent 连上去拿数据、改页面**；
4. **管理控制台需登录，后期可能接单点登录（SSO）、动态数据查询、全文检索、内容推荐**；
5. **前端用 Next.js**；
6. **Agent 改完后的发布，需人工确认**（人审卡点）；
7. **团队 Strapi 与 WordPress 均在用，熟练度相当**。

---

## 一、选型结论（直接给，不铺陈）

| 决策项 | 结论 | 一句话理由 |
|---|---|---|
| 前端 | **Next.js** | 需求方明确要求；React 全栈，承载「Agent 改代码改布局」 |
| 内容底座 | **Strapi v5（自托管）** | JS/TS 同栈，对 Agent 最友好；团队已在用 |
| 弃用 | WordPress / Payload / Astro | WP 的 PHP 生态是 Agent 的异质负担；Payload 需新学；Astro 纯静态不符应用化 |
| AI 网关 | **LiteLLM proxy**（或自研薄网关） | 模型无关路由 + 预算 + 审计 |
| Agent 入口 | **MCP 工具层 + 本地 Agent 直读仓库** | 你是第一入口，Strapi 是被调用的资源之一 |
| 后期扩展 | SSO / 全文检索 / 内容推荐 **预留不实现** | 需求方确认「后期才需要」 |

### 1.1 为何弃 WordPress

团队虽在用 WordPress，但你的目标是「Agent 改代码改布局」而非「运营拖拽改布局」——WordPress 的可视化编排（古腾堡）**在你的目标里用不上**，而其 PHP 主题/钩子/ACF 体系反而成为 Agent 要穿越的**异质负担**。Agent 全链路要求技术栈**尽可能是单一 JS/TS 心智**，Strapi + Next.js 天然满足，WordPress 不满足。

### 1.2 为何弃 Payload

Payload 与 Next.js 贴合度最高，但团队**需从零学习**；而 Strapi 团队已在用、熟练度相当——在「都熟」的前提下，选「对 Agent 同样友好且无需迁移学习」的 Strapi。

---

## 二、核心架构：三件事各归各位，Agent 是贯穿的手，人是唯一发布确认点

```mermaid
flowchart TB
  subgraph HUMAN["人（唯一发布确认点）"]
    YOU["你 · 本地 AI Agent（第一入口）"]
    OPS["运营（第二入口）"]
  end

  subgraph CODE["① 代码层 —— 布局 / block / 页面"]
    GIT["Next.js 仓库（.tsx / 组件）"]
    FLOW1["Agent 改代码 → PR → CI 预览 → 人确认 → 合并 → 构建"]
  end

  subgraph CONTENT["② 内容层 —— 文章 / 供需 / 询盘"]
    CMS["Strapi v5（draft/publish/审核/RBAC/登录）"]
    FLOW2["Agent 或运营改内容 → draft → 人确认 → Publish"]
  end

  subgraph DATA["③ 数据层 —— 拿数据看页面"]
    API["Strapi REST（只读，private 字段不下发）"]
    FLOW3["Agent 直接 fetch 读数据"]
  end

  subgraph LATER["后期扩展（预留）"]
    SSO["SSO"]
    SEARCH["全文检索"]
    REC["内容推荐"]
  end

  YOU --> GIT --> FLOW1
  YOU --> CMS --> FLOW2
  OPS --> CMS
  YOU --> API --> FLOW3
  CMS -.-> SSO
  CMS -.-> SEARCH
  CMS -.-> REC
```

**三条链路互不越界**：

1. **改布局 / 加 block** → Agent 改 Next.js 代码 → PR → CI 预览 → 人确认 → 构建上线；
2. **改内容 / 发文章 / 审供需** → Agent（MCP）或运营（后台）改 Strapi draft → 人确认 → Publish；
3. **拿数据** → Agent 直接读 Strapi 只读 REST。

**Agent 贯穿三条链路；人（你或运营）是唯一的发布确认点。**

---

## 三、Agent 全链路如何落地（对目标 1/2/3 的逐条回应）

### 3.1 开发场景（改首页 / 改布局 / 加 block）

- 布局与 block 是 **Next.js 代码**，Agent 在本地仓库改 `.tsx` 组件；
- 流程：Agent 读仓库 → 改代码 → `push` PR → CI 自动构建**预览站**，preview URL 回显到 Agent 对话 → 你/运营查看 → 人工确认合并 → 生产构建；
- **无生产直写路径**：服务器部署仅由 CI 或人工 SSH 触达，Agent 无法绕过预览直接上线；
- **「运营也能改」**：运营不改代码，而是**把「想改什么」告诉 Agent**（或告诉你），由 Agent 改代码，运营在预览确认即可。

#### 3.1.1 Agent 改代码分层（L0 / L1 / L2）——「技术不再介入」的可执行边界

「技术不再介入」不是「技术完全不介入」，而是**把技术介入从「日常」降为「低频例外」**。按改动风险分三层，日常运营 90% 以上的需求落在 L0/L1，技术真的可以不介入：

| 层级 | 改什么 | 谁来做 | 人做什么 | 技术介入 |
|---|---|---|---|---|
| **L0 内容/文案/字段** | 文章、标题、供需信息、文案、翻译、摘要 | Agent 全自动 | 只点「确认发布」 | ❌ 无 |
| **L1 局部组件** | 加一个 block、换图、改按钮文案、加一张卡片 | Agent 改代码 | 看 **visual diff（前后截图对比）+ 构建产物 diff**，确认 | ❌ 无（靠自动快照兜底） |
| **L2 布局/响应式/交互** | 改整页布局、响应式断点、深色主题、动效、导航结构 | Agent 改代码 + **强制技术复核** | 预览确认 + 技术背书后合并 | ✅ 是（低频） |

**L1 的落点机制是「visual diff」，这是让运营无需技术也能判断 Agent 改得对不对的唯一抓手**：

- Agent 改代码 → CI 构建预览站 → **自动截图（桌面 + 移动端 + 关键断点）** → 与上一版对比，只把「变了的地方」高亮给运营看；
- 运营看的是「我加的那个 block 出现了吗、别的地方有没有被搞乱」，**不需要看懂代码，只需要看懂「有没有意外变化」**；
- 配合 **构建产物 diff**（改了哪些文件、多少行、是否动了 `app.js` 全局脚本 / 主题变量等高风险文件），运营能获得一个「改动范围」的直觉；
- L2 是「技术例外介入」的窄门，低频触发，需在 PR 上强制技术 review 才能合并。

### 3.2 运营场景（审供需 / 发文章 / 摘要 / 翻译）

- Agent 通过 **MCP 工具层**读写 Strapi：
  - 读：`strapi_draft_list` / `strapi_content_get` / `listing_review_queue` / `inquiries_stats` / `site_health_report`；
  - 写（仅 draft/辅助字段）：`strapi_draft_create` / `strapi_draft_update` / `listing_review_assist` / `inquiry_reply_draft`；
- 运营在 Strapi 后台做可视化编辑、审核、点 Publish——**运营不碰代码、不碰 token、不碰 git**。

### 3.3 发布场景（人审卡点，目标 6）

- **发布权 = 人独占**。Agent 全链路终点是 `draft` / `ready-for-review`，最后的 Publish 由你或运营在 Strapi 后台点确认；
- RBAC 三角色：`ai-writer`（仅写 draft）/ `Editor`（含 publish，人工会话 + 2FA）/ `ai-ops`（仅 build trigger）；
- 架构性缺省：**任何 API token 均无 publish 权限**，从物理上消灭 Agent 误发布。

#### 3.3.1 发布锁真正的洞：`draft + build` 绕过路径

「写 token 直调 publish 返回 403」是**必要但不充分**的验证。真正的绕过路径不是直调 publish，而是：

> Agent 有 `ai-ops`（build trigger）＋ `ai-writer`（写 draft）→ **写一条 draft → 触发 build → 若 build 拉取「含 draft」的数据，draft 就上线了**。

因此发布锁的成立，取决于一个**显式开关**：**构建进程拉数据只拉 `publicationState=live`，草稿绝不进构建产物**。需三件事同时成立（缺一不可）：

1. **构建源数据强制 live-only**：build 脚本读 Strapi 显式 `?publicationState=live`，代码里不存在「读草稿」分支；此条写进 CI lint/校验；
2. **`ai-ops` 的 build trigger 与「谁能 publish」解耦**：build trigger 本身无害（只重建已 live 的内容），真正的锁在**数据源**而非 trigger——「控制数据源」才是发布锁的核心，而非「控制 build 权限」；
3. **A3 验收改成两条**：
   - 旧：写 token 直调 publish → 403 ✅（保留）；
   - **新增：写 token 写 draft → 触发 build → 断言该 draft 内容未出现在产物中** ✅（这才是真验）。

### 3.4 本地拿数据（目标 3）

- Agent 直接 `fetch` Strapi 只读 REST（配 `tk_read`），无需额外工具；
- private 字段（真实联系人 / 底价）在 REST 层即不下发——拿数据与脱敏红线天然一致。

---

## 四、护栏（沿用旧版红线，全部保留）

1. **发布锁**：AI 全链路终点是 `draft`，publish 仅人工会话（RBAC Editor + 2FA），API token 无 publish 权限；**构建源数据强制 `publicationState=live`，草稿绝不进构建产物**（堵「draft + build」绕过洞，详见 3.3.1）。
2. **审计**：`ai_audit_log` 表记录（时间 / agent 标识 / 模型 / token / 动作 / 对象 / diff 摘要）；AI 字段带 `aiGenerated` 标记可一键还原。
3. **幻觉与商誉护栏（三层）**：system 红线清单（禁编造客户名/数字/承诺）→ 事实白名单（数字只引用 CMS 已验证字段 + 数值 diff 校验）→ 发布前轻模型交叉核查。
4. **Prompt injection 防线**：访客输入包 `<untrusted_data>` 逐字转义注入 → 审核链路 Agent 工具面收窄（仅 `listing_review_assist`，无出站通道）→ 输出结构化只进 flag/score/summary → 红队样本回归。
5. **成本控制**：模型分级路由（轻模型摘要/分类/初筛，强模型长文/审查）；网关月度预算硬顶 $50（80% 告警、100% 降级只读）；结果缓存 + 单任务 token 上限。

---

## 五、分期规划

### 阶段 A · 底座（内容与发布主线，现在做）

| 里程碑 | 交付 | 验收 |
|---|---|---|
| **A1 底座** | Next.js 骨架 + Strapi 部署建模（articles/listings/inquiries）+ RBAC + 登录 + webhook | 登录可进后台；内容 draft/publish 可用；发布触发构建 |
| **A2 双入口** | MCP 工具层（你 Agent 一等公民）+ 运营后台可用 | 你日常高频操作（读/写草稿/审供需）全部对话化完成 |
| **A3 发布闭环** | Next 构建 + 原子发布 + 人审卡点 + publish 渗透自测 | 写 token 调 publish 返回 403；写 token 写 draft 后触发 build，断言 draft 内容未出现在产物；AI 进程 kill 后人工发布不受影响 |

### 阶段 B · 后期扩展（预留接口，不现在实现）

| 能力 | 接入方式（预留） |
|---|---|
| **SSO 单点登录** | Strapi 社区版无内置 → 后期上 Enterprise 或自写 OIDC 认证插件；A1 建模时用户体系预留对接口 |
| **全文检索** | 外接 Meilisearch，Strapi 集成；预留数据同步钩子 |
| **内容推荐** | 规则/算法层，依赖数据底座；A1 时预留埋点与标签字段 |

---

## 六、与团队现状的衔接

- **Strapi 经验复用**：团队已在用 Strapi，后台/建模/RBAC/API 无迁移学习成本；
- **WordPress 经验不浪费**：仅作为「团队能力储备」，本项目不采用；
- **Next.js 前端**：与 Strapi 通过 REST 交互，两端各归各位，Agent 全程 JS/TS 同栈。

---

## 七、风险与待定项

| 风险/待定 | 等级 | 说明与缓解 |
|---|---|---|
| SSO 形态（Enterprise 付费 vs 自写插件） | 待定 | 阶段 B 前定，影响 A1 用户体系建模预留方式 |
| 改布局 = 代码的「运营门槛」 | 中 | 运营不改代码，靠「对 Agent 说需求 + 预览确认」闭环，需运营培训一次 |
| Agent 改代码的质量与安全 | 中 | PR + CI 审查 + 人合并，无生产直写 |
| 成本（CI 每 PR 强模型审查） | 中 | CI 审查 token 必须并入网关预算，防预算硬顶形同虚设 |
| /wall 实时墙 | 已定 | **用 Next 运行时 fetch**（客户端轮询或 SWR，revalidate ≤60s），不依赖发布触发构建；Next 的 ISR 同时承接「发布后页面自动刷新」，动态数据查询（目标 4）与选型自洽 |
