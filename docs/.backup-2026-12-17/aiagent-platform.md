# AI Agent 原生运营与开发平台 · 正式方案

2026-12-17 ｜ 交付总监 · 齐活林 ｜ 状态：定稿

> 配套文档：执行计划见 `docs/plan.md`（任务级清单：业务红线整改 + 平台重建）。本文件只讲「方案」，不重复执行细节。

---

## 零、北极星与一句话结论

**北极星：开发、运营、内容发布，尽量依托 AI Agent 完成；技术不再介入是目标，但不是无条件目标。**

实现这句话的**关键认知**（本版相较 v2 的「地基修正」）：

> **「可视化编辑」与「Agent 全管」是两个并列的等价入口，不冲突、不排他，由运营按需选择。**
>
> - 想拖拽拼块 → 走 Strapi 后台可视化编辑；
> - 想交给 Agent 做 → 直接对 Agent 说需求，Agent 去做（写内容或写代码）；
> - 两者殊途同归，都收敛到「人确认发布」这一个卡点。

可视化编辑是脚手架**已具备**的资产，Agent 全管是**新增**的能力；二者叠加，让「技术不再介入」从口号变成「运营有两条都不需要技术的路可走」——这正是本方案相较 v2 的增量：**v2 只有 Agent 一条路，本版把「可视化编辑」这条现成的路也纳入，运营多一个选择，而非被限制在单一入口。**

---

## 一、现状事实（不可忽略的已存在资产）

团队已有自研脚手架 `templatestrapicli`，这是一套**已经跑通的「动态区块 CMS + Next 前台」一体化方案**，是本方案的地基，不是从零开始：

| 能力 | 状态 |
|---|---|
| **Next.js 15 App Router 前台** | ✅ 已有（含 ISR、on-demand revalidate、draft 预览、sitemap/JSON-LD） |
| **Strapi 5 后端 + 登录体系** | ✅ 已有（OIDC/Logto，默认关闭，可启用） |
| **10 个区块 SectionRenderer 注册表** | ✅ 已有（hero / card-grid / signal-band / process-flow / split-media / content-grid / stat-strip / cta-band / logo-wall / solution-list） |
| **Page 集合 + Dynamic Zone 拼页** | ✅ 已有（运营后台拖拽增删排序区块，无需改代码） |
| **双站 skin 体系、内容种子、Docker Compose 部署** | ✅ 已有 |
| **Agent 工作流约定** | ✅ 已有（issue-tracker / triage 标签 / ADR / domain docs） |

**结论：本方案不是「选型」，而是「在已有脚手架上定义 Agent 如何介入」。「选型结论」一章在 v2 里的意义已大幅弱化——前端就是 Next.js、内容底座就是这套 Strapi 脚手架，均已就位。**

---

## 二、核心架构：两条变更路径，各归其位

```mermaid
flowchart TB
  subgraph HUMAN["人（唯一发布确认点）"]
    YOU["你 · 本地 AI Agent（第一入口）"]
    OPS["运营（可视化拼块入口）"]
  end

  subgraph PATH1["路径① 内容/布局日常变更 —— 不写代码"]
    CMS["Strapi 后台（draft/publish/审核/RBAC）"]
    DZ["Dynamic Zone 拖拽拼块（10 区块）"]
    FLOW1["运营拖拽 / Agent 写内容 → draft → 人确认 → Publish → revalidate"]
  end

  subgraph PATH2["路径② 新增 block / 增强 block —— 写代码（Agent 例外）"]
    GIT["Next.js 仓库（sections/*.tsx + SectionRenderer 注册表）"]
    FLOW2["Agent 改代码 → PR → CI visual diff 预览 → 人确认 → 合并 → 构建"]
  end

  subgraph PATH3["路径③ 拿数据"]
    API["Strapi REST（只读，private 字段不下发）"]
    FLOW3["Agent 直接 fetch 读数据"]
  end

  YOU --> CMS --> FLOW1
  OPS --> DZ --> FLOW1
  YOU --> GIT --> FLOW2
  YOU --> API --> FLOW3
```

**三条路径的关系（本版核心）：并列等价，非强制排序**

1. **路径①（可视化编辑）与路径②（Agent 写代码）是并列入口**——改内容、改布局（增删排序现有 block），运营**既可以拖拽，也可以交给 Agent 做**，由运营按需选；
2. **路径②（Agent 写代码）覆盖「可视化编辑做不到」的事**——需要一种**新类型**的 block、给既有 block 加新能力、改响应式/皮肤/动效等，按 L0/L1/L2 分层管控（见 3.1）；
3. **路径③（拿数据）贯穿**——Agent 直接读只读 REST，private 字段不下发。

**「人（你或运营）是唯一的发布确认点」这一条不变。**

---

## 三、组件契约层：让 Agent「感知」组件（Agent 全管的技术地基）

Agent 能改布局、加 block、写内容的前提，是它**先知道「有哪些组件、每个组件有哪些字段、有哪些变体枚举」**。若 Agent 感知不到组件，就会凭空发明不存在的组件、用错字段、编造枚举值——这正是幻觉护栏（护栏 3）要防的**根因之一**。

现状：脚手架有 10 个 section + 9 个 element + 9 个 shared，schema 定义在 `strapi/src/components/**/*.json`，但**没有一份「给 Agent 消费的组件契约」**（`docs/design/strapi-schema.md` 是给人看的定稿，全仓无 `CONTEXT.md`）。

**解法：建立「组件契约层」，作为单一事实源，从代码生成、不手写维护。**

| 层级 | 内容 | 给谁 | 维护方式 |
|---|---|---|---|
| ① 代码 schema（已有） | `strapi/src/components/**/*.json` | 运行时 | 手工，唯一权威 |
| **② 组件契约文档（新增）** | 每个 section/element 的 `__component` 名、字段清单、变体枚举、取值约束、用法示例 | **Agent + 人** | **从 ① 自动生成**，禁止手写 |
| ③ domain docs（部分有） | 领域词汇表、ADR | Agent | 手工（已有约定） |

**关键设计决策：② 必须从 ① 生成，绝不手写第二份。** 手写两份必然漂移——改了 `hero.json` 加字段，契约就过期，Agent 就会用旧契约写错。生成式契约才能保证「Agent 感知到的」与「运行时真实的」永远一致。

落地三步：

1. **生成 `docs/agents/component-catalog.md`**：脚本扫描 `strapi/src/components/**/*.json` 自动产出，每个组件列出 `__component` 名、字段树、变体枚举（如 `split-media` 的 `rightPanel.kind` 有 6 种、`card-grid` 的 `theme` 有 default/tint/navy）；
2. **接入 Agent 工作流**：在 `CLAUDE.md` / `docs/agents/domain.md` 加硬规则——「Agent 改代码/写内容前必须先读 `component-catalog.md`；新增或修改任何组件 schema 后必须重新生成契约并同步提交；凭空发明组件/字段/枚举视为幻觉，走红线清单」；
3. **MCP 增强（可选，非前提）**：在 A2 的 MCP 工具层加 `list_components` 工具，Agent 调它拿实时清单，替代读静态文件。

---

## 四、Agent 介入边界：L0 / L1 / L2 分层（「技术不再介入」的可执行边界）

「技术不再介入」不是「技术完全不介入」，而是**把技术介入从「日常」降为「低频例外」**：

| 层级 | 改什么 | 谁来做 | 人做什么 | 技术介入 |
|---|---|---|---|---|
| **L0 内容/文案/字段** | 文章、标题、供需信息、文案、翻译、摘要 | Agent 全自动（写 draft） | 只点「确认发布」 | ❌ 无 |
| **L-1 布局日常变更** | 增删排序**现有** block | **运营拖拽 Dynamic Zone，或交给 Agent 做**（二选一，按需选） | 拖拽发布 / 确认 Agent 结果 | ❌ 无 |
| **L1 新增 block / 换组件** | 加一个新类型 block、换图、加卡片 | Agent 改代码 | 看 **visual diff + 构建产物 diff**，确认 | ❌ 无（靠自动快照兜底） |
| **L2 布局结构 / 交互增强** | 改整页布局、响应式断点、皮肤、动效、导航结构 | Agent 改代码 + **强制技术复核** | 预览确认 + 技术背书后合并 | ✅ 是（低频） |

> 注：L-1 是脚手架**已经具备**的能力，与「Agent 全管」并列——运营既能自己拖拽，也能交给 Agent，二者不冲突、不排他。L-1 因此成为「技术不介入」目标下运营最省力的一条路，但**不是唯一的路**。

**L1 的落点机制是「visual diff」**，这是让运营无需技术也能判断 Agent 改得对不对的唯一抓手：

- Agent 改代码 → CI 构建预览站 → **自动截图（桌面 + 移动端 + 关键断点）** → 与上一版对比，只把「变了的地方」高亮给运营看；
- 运营看的是「我加的那个 block 出现了吗、别的地方有没有被搞乱」，**不需要看懂代码**；
- 配合 **构建产物 diff**（改了哪些文件、多少行、是否动了 `app.js` 全局脚本 / 主题变量等高风险文件），运营获得「改动范围」直觉；
- L2 是「技术例外介入」的窄门，低频触发，PR 上强制技术 review 才能合并。

---

## 五、发布锁与人审卡点

- **发布权 = 人独占**。Agent 全链路终点是 `draft` / `ready-for-review`，最后 Publish 由你或运营在 Strapi 后台点确认；
- RBAC 三角色：`ai-writer`（仅写 draft）/ `Editor`（含 publish，人工会话 + 2FA）/ `ai-ops`（仅 build trigger）；
- **任何 API token 均无 publish 权限**，从物理上消灭 Agent 误发布。

### 5.1 发布锁真正的洞：`draft + build` 绕过路径

「写 token 直调 publish 返回 403」是**必要但不充分**的验证。真正的绕过路径是：

> Agent 有 `ai-ops`（build trigger）＋ `ai-writer`（写 draft）→ **写一条 draft → 触发 build → 若 build 拉取「含 draft」的数据，draft 就上线了**。

因此发布锁的成立，取决于一个**显式开关**：**构建进程拉数据只拉 `publicationState=live`，草稿绝不进构建产物**。需三件事同时成立（缺一不可）：

1. **构建源数据强制 live-only**：build 脚本读 Strapi 显式 `?publicationState=live`，代码里不存在「读草稿」分支；此条写进 CI lint/校验；
2. **`ai-ops` 的 build trigger 与「谁能 publish」解耦**：build trigger 本身无害（只重建已 live 内容），真正的锁在**数据源**而非 trigger；
3. **验收改成两条**：
   - 写 token 直调 publish → 403 ✅；
   - **写 token 写 draft → 触发 build → 断言该 draft 内容未出现在产物中** ✅（这才是真验）。

---

## 六、护栏（红线，全部保留）

1. **发布锁**：AI 全链路终点是 `draft`，publish 仅人工会话（RBAC Editor + 2FA），API token 无 publish 权限；**构建源数据强制 `publicationState=live`**（堵「draft + build」绕过洞，见 5.1）。
2. **审计**：`ai_audit_log` 表记录（时间 / agent 标识 / 模型 / token / 动作 / 对象 / diff 摘要）；AI 字段带 `aiGenerated` 标记可一键还原。
3. **幻觉与商誉护栏（三层）**：system 红线清单（禁编造客户名/数字/承诺）→ 事实白名单（数字只引用 CMS 已验证字段 + 数值 diff 校验）→ 发布前轻模型交叉核查。**根因补充：组件感知缺位是幻觉的源头之一**——Agent 凭空发明组件/字段/枚举，故强制「改代码/写内容前先读组件契约（见三）」，未读契约即产出视为幻觉。
4. **Prompt injection 防线**：访客输入包 `<untrusted_data>` 逐字转义注入 → 审核链路 Agent 工具面收窄（仅 `listing_review_assist`，无出站通道）→ 输出结构化只进 flag/score/summary → 红队样本回归。
5. **成本控制**：模型分级路由（轻模型摘要/分类/初筛，强模型长文/审查）；预算用**模型供应商原生额度 + Agent 侧调用计数**双重兜底（80% 告警、100% 降级只读）；结果缓存 + 单任务 token 上限。

> **不引入独立 AI 网关（如 LiteLLM）**：其「多供应商路由/多租户/统一计价」抽象与本方案「单 Agent 直连模型」的拓扑相反，属架构污染。预算、审计、分级路由分别由供应商原生额度、`ai_audit_log`、Agent 编排配置承担，少一个常驻组件就少一个运维/故障/泄漏 token 点。

---

## 七、分期规划

### 阶段 A · 底座（现在做）

| 里程碑 | 交付 | 验收 |
|---|---|---|
| **A0 组件契约** | 生成脚本扫描 `strapi/src/components/**/*.json` 产出 `docs/agents/component-catalog.md`；`CLAUDE.md`/`domain.md` 加「改代码前先读契约」硬规则 | Agent 读契约即可枚举全部 section/element 及字段/变体枚举；改动 schema 后重生成契约同步提交 |
| **A1 底座复用** | 以 `templatestrapicli` 为地基建模（articles/listings/inquiries 对齐已有 6 CT + 27 组件）+ RBAC + 登录 + webhook | 登录可进后台；Dynamic Zone 拖拽可拼页；内容 draft/publish 可用；发布触发 revalidate |
| **A2 双入口** | MCP 工具层（你 Agent 一等公民 + `list_components` 工具）+ 运营后台（Dynamic Zone 拖拽）可用 | 你日常高频操作（读/写草稿/审供需）全部对话化；运营无需技术完成布局日常变更 |
| **A3 发布闭环** | Next 构建 + 原子发布 + 人审卡点 + publish 渗透自测 | 写 token 调 publish 返回 403；写 token 写 draft 后触发 build，断言 draft 未出现在产物；AI 进程 kill 后人工发布不受影响 |

### 阶段 B · 后期扩展（预留接口，不现在实现）

| 能力 | 接入方式（预留） |
|---|---|
| **SSO 单点登录** | 脚手架已内置 OIDC/Logto 登录体系（默认关闭），启用即可，无需另做；A1 时保留对接口 |
| **全文检索** | 外接 Meilisearch，Strapi 集成；预留数据同步钩子 |
| **内容推荐** | 规则/算法层，依赖数据底座；A1 时预留埋点与标签字段 |

---

## 八、前端选型说明（Next.js）

本方案前端定为 **Next.js**，理由：

1. 需求方明确要求 Next.js，且团队熟悉；
2. **`templatestrapicli` 脚手架本身就是 Next 15 + Strapi 5 的一体化实现**，选 Next.js 是「复用已跑通的资产」而非「从零选型」——任何其他前端形态（如 Astro 静态站）都意味着弃用这套现成脚手架，得不偿失；
3. Next.js 的 ISR 天然承接「动态数据查询」（需求方目标 4）与 `/wall` 准实时场景。

**/wall 实时墙落定**：用 Next 运行时 fetch（客户端轮询或 SWR，revalidate ≤60s），不依赖发布触发全站构建。

---

## 九、风险与待定项

| 风险/待定 | 等级 | 说明与缓解 |
|---|---|---|
| 运营对「双入口」的认知 | 低 | 需运营培训一次：可视化编辑与 Agent 全管是并列选择，同一件事两条路都能走，按需选即可，无强制排序 |
| Agent 改代码的质量与安全（L1/L2） | 中 | L1 靠 visual diff 兜底、L2 强制技术复核，无生产直写 |
| 成本（CI 每 PR 强模型审查） | 中 | CI 审查 token 并入预算口径，防预算硬顶形同虚设 |
| 脚手架业务净化后的改造工作量 | 待定 | `templatestrapicli` 为「示例占位」形态，落地需按 site 枚举 / 路由 / 皮肤清单改造（见脚手架 README 第四节） |

---

## 十、文档分工

- `docs/aiagent-platform.md`（本文件）= 正式方案：架构、边界、护栏、分期，自洽，不依赖其他文档；
- `docs/plan.md` = 执行计划：任务级清单（红线整改 + 平台重建），含交付物与验收标准；
- 后续决策沉淀用 **ADR**（脚手架 `docs/adr/` 约定），本文件只保留「定稿结论」，不重复推演过程。
