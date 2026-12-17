# Token Ocean 门户 · 开发线/运营线分离与多环境版本治理 · 架构方案

2026-12-17 ｜ 架构师 · 齐活林（高见远）｜ 状态：v1.7 修订（依据用户事实更正：①旧站即 Next SSR ②Cloudflare 证书 ③程序包发布 + 华为云 RDS（v1.1 误解，v1.5 已再更正） ④RDS 单实例 ⑤Next SSR 跑在 Cloudflare Workers ⑥接入链路 DNS→CF→华为云 ELB→内网 ECS ⑦后端 SWR 镜像发布（slhy-cms:runtime）⑧runtime 常驻 tag 每次发版覆盖升级已确认 ⑨C3/C5/C6/C7/C8 已收敛为架构师推荐方案）

> 配套文档：正式方案 `docs/aiagent-platform.md`（架构、边界、发布锁、护栏、分期、迁移）；执行计划 `docs/plan.md`（任务级清单）。
> 本文是上述两份文档在「**环境工程 + 版本治理 + 拓扑修正**」层面的补充与演进，**不推翻**已有结论（发布锁、护栏、L0–L3、A0–A4 分期）。
>
> **标注约定**：
> - **已核实** = 只读查看 `templatestrapicli` 脚手架代码/文档确认的事实；
> - **用户告知** = 主理人转述的用户已确认事实（本次架构的直接输入）；
> - **推断** = 尚无实测证据、需在实施时验证的判断；
> - **建议/推荐** = 架构师权衡后给出的可拍板选项。

---

## 〇、一句话结论

**把现有方案里混在「双入口」中的两类 Agent 行为，在「环境 + 凭据 + 流程」三个层面彻底拆成两条互不相交的线——开发线（写代码）与运营线（写内容）；两条线各持一套独立凭据、各走一套独立门禁，只在「人确认发布」这一点交汇；同时把部署拓扑从「假设单机四服务」修正为「Cloudflare Workers（Next SSR 边缘运行时）+ 华为云 ELB（公网入口）→ 内网 ECS（Strapi Docker 容器，镜像来自 SWR）+ 华为云 RDS（数据库，单实例）」这一真实形态，并为代码发布补齐版本号、变更记录与可追踪回退的版本治理（以「镜像 tag」为回退锚点）。**

---

## 一、目标与非目标

### 1.1 本方案要解决（目标）

| # | 目标 | 说明 |
|---|---|---|
| G1 | **开发线 / 运营线彻底分离** | Agent 写代码（L2/L3）与 Agent 写内容（L0/L1）在环境、凭据、流程三层面互不相通，杜绝「一条线被攻破/误操作即波及另一条线」 |
| G2 | **本地开发尽量贴近生产** | 本地、测试、生产三环境的**编排与运行方式尽量一致**（本地用 Docker Compose 起服务、连本地 MySQL；生产用「SWR 镜像 + Docker 发布 + 华为云 RDS」），在明确标注一致性边界的前提下形成「本地开发 → 测试 → 发布」闭环 |
| G3 | **版本治理 + 发布/回退严格管控** | 语义化版本、变更记录、镜像 tag 策略、可追踪发布历史；代码回退与内容回退边界清晰 |
| G4 | **正视真实部署拓扑** | 不再假设「单机四服务同机同入口」，承认「前端已是 Next SSR + Cloudflare、Strapi 在华为云新加坡 ECS、数据库用华为云 RDS」的现状，并给出可落地的映射 |

### 1.2 本方案不解决（非目标）

| # | 非目标 | 归属 |
|---|---|---|
| N1 | 发布锁、护栏、L0–L3 边界本身的定义与验收 | 已在 `aiagent-platform.md` 第五节/第七节/第四节定稿，本文只做**衔接**不重写 |
| N2 | 单站改造、默认英文、内容建模、访客提交等业务功能 | 已在 `plan.md` A1/T1 定稿 |
| N3 | SSO / 2FA 的具体实现 | 已在 `plan.md` A4-1 定稿（工作量待评估） |
| N4 | 高可用、自动扩缩容、多副本 | 现有方案已声明「单副本、无高可用」为已知运维风险，本文不扩大范围 |
| N5 | 具体 CI 配置、compose 文件、runbook 的逐行实现 | 本文给架构与决策，落地细节由工程师在对应任务中实现 |

---

## 二、现状事实与拓扑矛盾（本次必须正视的点）

### 2.1 已核实事实（脚手架）

| 事实 | 来源 |
|---|---|
| 四服务编排 `nginx → next → strapi → mysql`，nginx 是**唯一公网入口**（80/443），strapi/mysql 仅容器网 | `deploy/docker-compose.yml`（已核实） |
| 镜像**不在服务器构建**：本地/CI 构建推镜像仓库，ECS 上 `docker compose up --no-build`；strapi 为 entrypoint 模式（代码 volume 挂入 + 容器内装依赖） | `deploy/docker-compose.yml`、`deploy/README.md`（已核实） |
| nginx 同时服务 `SITE_DOMAIN`（主站）与 `ADMIN_DOMAIN`（Strapi 后台/API/媒体），即**同机同入口**假设 | `deploy/nginx/templates/example.conf.template`（已核实） |
| web 镜像构建期固化 sitemap/robots，但**对 Strapi 不可达容错为空集**（构建不依赖 Strapi 可达） | `deploy/README.md` §1（已核实） |
| 三 token 分立：`WEBHOOK_TOKEN` / `PREVIEW_SECRET` / `STRAPI_PREVIEW_TOKEN`；缺失/等于默认值即报错（`:?` 校验） | `deploy/.env.example`（已核实） |
| 仓库**无任何 CI 配置**（无 `.github`、无 gitlab-ci） | 只读核查（已核实） |
| Next 15 + Strapi 5.49；31 个测试文件（web 19 + strapi 12） | package.json、测试目录（已核实） |
| 版本号均为 `0.1.0`，无 tag 策略、无 CHANGELOG、无发布历史 | `web/package.json`、`strapi/package.json`（已核实） |

> 注：2.1 所列是**脚手架默认 runbook**（docker-compose 含 mysql 容器、镜像推送方式）。**真实生产已回到「镜像发布」主线，但细节有偏离**（SWR 镜像 + Docker 发布 + 华为云 RDS，见 2.2），故脚手架 compose 中的 mysql 服务在生产**不采用**，仅作为本地 dev 的 RDS 替代保留；镜像 tag 治理（`runtime` 常驻 tag → 不可变版本 tag）是本方案要补的重点。

### 2.2 用户告知事实（本次架构直接输入，修订依据）

以下为本次修订的依据，**用户告知，视为最高优先级真实输入**：

1. **旧站本身就是 Next SSR**（Strapi + Next.js + GitHub + Cloudflare），**不是静态页**。前端已是 Next SSR + Cloudflare 的现状，**无需「迁移为 SSR」**，只需在现有拓扑上补版本治理与流程管控。（推翻了原 v1.0 中「前端是旧站静态页、需从静态托管迁移为 SSR」的判断前提。）
2. **Cloudflare 证书已定案**：使用 Cloudflare 证书（原 C2 的「证书侧」已定案为 CF 证书）；接入链路为 **DNS → Cloudflare → 华为云 ELB（负载均衡）→ 内网 ECS**，真实客户端 IP 需穿两层（CF → ELB → ECS）正确传递，见 5.3。
3. **Strapi 后端实际上是走 SWR 镜像仓库 + Docker 发布**（**对 v1.1 理解偏差的再更正**）：v1.1 曾据早期沟通把发布方式误记为「没有 SWR、直接发布程序包」，**现已定案推翻**——真实情况是**后端用 Docker 发布，镜像走华为云新加坡节点的 SWR 镜像仓库**，镜像名为 **`slhy-cms:runtime`**（tag 为 `runtime`，这很可能是「运行时常驻 tag」而非带版本号的不可变 tag，本身即一个待治理问题，见 6.3/ADR-4/C10）；数据库仍用**华为云 RDS**（不是 compose 里的 mysql 容器），此点不变。据此，v1.1 被改写的 ADR-4 与 6.3「程序包版本策略」需**再次改回「镜像 tag 策略」**。
4. **Strapi（后端 CMS）以 Docker 容器跑在华为云新加坡 ECS（内网节点）**，镜像来自 SWR（`slhy-cms:runtime`），对外经 **华为云 ELB（负载均衡）** 代理，ELB 是公网入口。
5. **网站前端发布在 GitHub，使用 Cloudflare 托管/代理前端（Next SSR，跑在 Cloudflare Workers）**。
6. 用户已确认倾向：**本地开发用 Docker Compose 起服务**。既然后端生产也是 Docker 镜像发布，本地 compose 起服务与生产的「同栈镜像」**又重新成立**；但前端（本地 Next 容器模拟 vs 生产 Workers）与数据库（本地 mysql 容器 vs 生产 RDS）仍有形态差异，一致性边界在 5.1 重新界定。

### 2.3 由此产生的矛盾（本方案要解决的）

依据 2.2 的三处更正，原 v1.0 的「三处矛盾」重审如下：

1. **「同机同入口」 vs 「前端 Cloudflare 边缘 + 后端新加坡 ECS + RDS」**（改写）：脚手架 nginx 是唯一入口、同时服务主站与 admin 子域；但真实现状是**前端 Next SSR 已在 Cloudflare 之后**、Strapi 在 ECS、数据库在 RDS。二者**不是同一种拓扑**——nginx 同机同入口只是脚手架的理想化，真实是「边缘 + Origin + 托管 DB」三层。此矛盾仍成立，但焦点从「前端是否静态」转为「**前端 Next SSR 的运行时究竟落在 Cloudflare 侧还是某个 Origin 侧**（需运维确认托管方式，见 C9）」。
2. ~~「静态前端托管 vs Next 需要运行时」~~（**不再成立，删除**）：用户已确认**旧站就是 Next SSR**，不存在「静态前端需迁移为 SSR」的前提。前端已是 Next SSR + Cloudflare，本方案**不做 SSR 迁移、不做静态导出**，只在其上补版本治理与流程管控。
3. **「替换 Docker 镜像并重启」 vs 「常驻 tag 无版本号可回退」**（改写并适配）：现有 A3-1 发布闭环是「替换 Docker 镜像并重启」（与脚手架 runbook 的镜像发布一致），但镜像 tag 用的是 `runtime` 这类**常驻 tag 而非带版本的不可变 tag**——每次推送都覆盖同一个 tag，导致**无版本号、无发布历史、回退不可追踪**（只能凭记忆找「上一个镜像 digest」，而 digest 若未登记即丢失）。此矛盾仍成立，且这正是本方案要治理的点：把常驻 tag 治理为 SemVer 不可变 tag + digest 登记 + 保留策略，为回退提供可靠锚点。

---

## 三、总体架构：两条线 × 三个环境

两条「线」是**职责维度**，三个「环境」是**物理维度**。二者正交：每个环境都会被两条线以不同凭据、不同对象访问。

```mermaid
flowchart TB
  subgraph HUMAN["人 · 唯一发布确认点（两类发布）"]
    TECH["技术<br/>代码复核 + 版本发布审批"]
    EDITOR["运营 / 编辑<br/>预览确认 + Publish"]
  end

  subgraph DEVL["🛠 开发线 · 写代码（L2/L3）"]
    direction TB
    DA["开发线 Agent<br/>本地运行 · 只持 git + CI 凭据"]
    REPO["Git 仓库<br/>web/ strapi/ deploy/"]
    CI["CI 流水线<br/>类型·lint·测试·构建·契约同步"]
    REG["镜像仓库 SWR（新加坡，不可变 tag）<br/>vX.Y.Z + digest 登记 + 发布记录"]
  end

  subgraph OPSL["📝 运营线 · 写内容（L0/L1）"]
    direction TB
    OA["运营线 Agent<br/>MCP · 只持 ai-writer 草稿令牌"]
    MCP["MCP 工具层<br/>列组件·读草稿·写草稿·审核辅助"]
    CMS["Strapi<br/>服务端强制草稿 + RBAC"]
  end

  subgraph ENV["三环境 · 同栈编排（本地）／SWR 镜像 + Docker + RDS（生产）"]
    DEV["dev 本地<br/>localhost · 本地 MySQL · 种子数据"]
    STG["staging 测试<br/>staging 子域 · RDS(staging) · 匿名化数据"]
    PROD["prod 生产<br/>Cloudflare(Next SSR) + SG ECS(Strapi) + RDS(prod)"]
  end

  DA --> REPO --> CI --> REG
  REG -->|"镜像部署（staging 先行）"| STG
  REG -->|"审批后发布（prod）"| PROD
  TECH -.->|"复核 / 版本审批"| CI

  OA --> MCP --> CMS
  CMS -->|"草稿（staging 演练）"| STG
  CMS -->|"草稿（prod 上线后）"| PROD
  EDITOR -.->|"Publish（发布锁）"| CMS

  STG -.->|"门禁通过"| PROD
```

**读图要点**：

- 开发线 Agent 的终点是**镜像仓库 SWR**（镜像 + digest 登记 + 版本记录，经 CI），运营线 Agent 的终点是 **Strapi 草稿**；两者**在凭据与产物上不相交**。
- 两条线都触达 staging（开发线部署镜像做验证、运营线演练内容流程），这是唯一交汇点，由**凭据隔离 + 门禁**约束，见第四节。
- 人（技术 / 编辑）是两个「发布」的唯一确认点：技术确认**代码发布**（版本部署），编辑确认**内容发布**（Publish）。

---

## 四、开发线 / 运营线分离架构

### 4.1 三条边界

| 边界 | 开发线（写代码 L2/L3） | 运营线（写内容 L0/L1） |
|---|---|---|
| **职责边界** | 改 `web/src`、`strapi/src/**/schema`、`deploy` 等仓库文件：新增区块、改结构与交互、改响应式/皮肤/动效、改部署配置 | 改 CMS 字段值：文章/标题/文案/摘要、增删排序现有区块、往现有区块增删条目、供需审核辅助 |
| **环境边界** | 本地 dev（完整 compose）+ Git + CI + **staging（部署验证）**；**不直接写 prod**（prod 只经 CI + 人工审批部署） | **staging（内容演练）** + **prod（草稿）**；不碰代码仓库、不碰镜像仓库 SWR、不碰部署 |
| **权限边界** | 持：git 写（feature 分支）+ CI 触发 + 本地 compose；**不持**：`ai-writer` 内容令牌、prod 部署凭据（SSH/镜像推送）、任何 Strapi 写令牌 | 持：`ai-writer` 草稿令牌 + MCP 工具层；**不持**：git 写、CI、镜像仓库 SWR、ECS 登录、任何部署凭据 |

### 4.2 凭据矩阵（谁持有什么、能碰什么）

| 主体 | git 写/PR | CI/镜像推送(SWR) | ECS 部署(SSH) | `ai-writer` 内容草稿 | Publish 发布 | 缓存刷新令牌 | 预览只读令牌 |
|---|---|---|---|---|---|---|---|
| **开发线 Agent** | ✅（feature 分支） | ❌（仅 CI 持） | ❌ | ❌ | ❌ | ❌ | ❌ |
| **运营线 Agent** | ❌ | ❌ | ❌ | ✅（草稿） | ❌ | ❌ | ✅（读草稿预览） |
| **技术（人）** | ✅ | ✅（紧急直推） | ✅ | ❌（走后台会话） | ✅（管理员） | ✅（自动/运维） | ✅ |
| **运营/编辑（人）** | ❌ | ❌ | ❌ | ✅（后台会话） | ✅（Editor） | ✅（自动） | ✅ |
| **CI（机器）** | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Strapi webhook（机器）** | ❌ | ❌ | ❌ | ❌ | ❌ | ✅（自动触发） | ❌ |

> 本矩阵与 `aiagent-platform.md` 5.3 的「三种身份四类凭据」**完全兼容**，只是在「Agent」这一格上再细分出开发/运营两条线，并明确各自**不持**什么。红线不变：**Agent 运行环境不持有部署凭据（ECS 登录、镜像仓库 SWR），代码发布只经 CI 与人工。**

### 4.3 安全隔离的核心机制（如何衔接，而非推翻）

现有方案的「发布锁 + 护栏」已解决「**Agent 不能发布**」；本方案补上它没覆盖的「**两条 Agent 不能互相越界**」。两者叠加，形成四层：

1. **凭据互斥（本方案新增）**：同一个 Agent 会话在启动时**声明所属线**，编排器只注入该线的凭据面（开发线 = git+CI；运营线 = ai-writer+MCP），**两条线的凭据永不同时出现在同一进程/会话**。落在实现上：两套 MCP 工具集（`code-*` vs `content-*`）+ 两套密钥注入路径，互不共享。
2. **环境隔离（本方案新增）**：dev/staging/prod 三环境**独立 `.env` + 独立数据卷 + 独立凭据**（见第五节）。开发线 Agent 即便误操作，也只能污染 dev/staging 的代码部署，**够不到 prod 内容**；运营线 Agent 即便令牌泄漏，也只能写草稿，**改不了仓库也发布不了**（发布锁）。
3. **发布锁（沿用，`aiagent-platform.md` §5）**：Strapi 服务端对 Agent 令牌写请求强制落为草稿、显式发布 403、无草稿态类型禁写。这是运营线 Agent 的**主闸**，本方案不做任何削弱。
4. **护栏（沿用，`aiagent-platform.md` §7）**：审计（服务端记录每次写入）、幻觉三层防线、Prompt injection 防线、成本控制——两条线的 Agent 各自受其约束，只是**护栏的「工具面」随线而变**（见 4.4）。

> 一句话：**发布锁拦的是「Agent → 线上」这一跳；本方案拦的是「运营线 Agent ↔ 开发线 Agent」这一跳。** 前者已在案，后者是本次补齐。

### 4.4 Agent 在两条线中的角色与护栏差异

| 维度 | 开发线 Agent | 运营线 Agent |
|---|---|---|
| **工具面** | 读契约 → 改代码 → 本地 compose 自测 → 提交 PR → 触发 CI | 读契约（`list_components`）→ 写草稿 → 读草稿预览 → 供需审核辅助 |
| **能做什么** | 新建区块（L2）、结构与交互（L3） | 写内容（L0）、增删排序现有区块（L1） |
| **绝对不能做** | 写任何内容（无 ai-writer 令牌）；改 `site-config-*`；绕过技术复核直推 prod | 改仓库文件；发布（发布锁 403）；写无草稿态类型（`site-config-*`、改造前的 `insight-entry`） |
| **护栏重点** | 幻觉护栏（先读契约、凭空发明组件=幻觉）、CI 门禁、L2/L3 分级复核 | 幻觉护栏（事实白名单、数值校验、交叉核查）、Prompt injection 防线、审计与生成标记 |
| **人审卡点** | 技术复核（上线前全部；上线后 L2 看 visual diff，L3 始终复核） | 编辑在后台 Publish（发布锁） |
| **成本** | 共用同一供应商账号硬上限 + 平台软上限（`aiagent-platform.md` §7 护栏 5） | 同左 |

---

## 五、多环境部署体系（dev → staging → prod）

### 5.1 本地与生产的一致性边界（SWR 镜像 + Docker + RDS 下重新界定）

既然后端生产也是 **SWR 镜像 + Docker 发布**（镜像 `slhy-cms:runtime`，治理后为 `slhy-cms:vX.Y.Z`），本地 dev 用 compose 起服务与生产后端**已回到「同栈镜像」**；仍存在形态差异的只有**前端**（本地 Next 容器模拟 vs 生产 Cloudflare Workers）与**数据库**（本地 mysql 容器 vs 生产华为云 RDS）。据此重新界定：

- **编排源仍是单一 compose（仅 dev/staging 本地侧）**：`deploy/docker-compose.yml` 仍作为**本地 dev 与 staging 的编排源**（Single Source of Truth），起 `nginx → next → strapi` 三个服务；**mysql 不再作为 compose 内的业务数据库**（见下）。
- **后端（strapi）已同栈镜像**：本地/staging 用 compose 按同 commit 构建 strapi 镜像、生产用 SWR 的 `slhy-cms:vX.Y.Z` 镜像跑同一容器——**运行时与发布形态一致**，一致性回归为「同一镜像 + 同一 tag」。
- **前端（next）形态仍有差异**：本地/staging 用 Next 容器模拟 SSR（复刻 Workers 上 ISR/草稿预览/`/wall` 的行为），生产则是 **Cloudflare Workers** 边缘运行时——二者**不是同一运行时**，只能保证「代码一致 + 行为对齐」，差异通过适配器与配置隔离，见 ADR-7/C9。
- **数据库按环境分两种形态**：
  - **dev（本地）**：用**本地 MySQL**（可保留 compose 里的一个 `mysql` 服务作为 RDS 的 dev 替代，或连宿主机 MySQL）——仅用于开发自测，数据可销毁；
  - **staging / prod**：连**华为云 RDS**（**单实例**内 staging 与 prod 各自独立库 + 独立账号，见 5.3），**不在 compose 内**。compose 里只保留指向 RDS 的连接串（`DATABASE_HOST` / `DATABASE_PORT` / 凭据），不包含 mysql 容器。
- **产物一致性以「同一镜像 tag」表达（后端）**：后端生产与本地/staging 跑**同一 strapi 镜像 tag**（同 commit 构建），保证「本地跑的 = 生产跑的」在**镜像层面**一致；前端以「同一代码 commit + 同一 Next worker 部署版本」保证代码一致，运行时差异（Workers vs 本地容器）以显式配置隔离。
- **一致性边界（诚实标注）**：本地 compose 复刻的是「**后端同栈镜像 + 应用拓扑 + 代码版本**」，**不承诺**复刻「前端 Workers 运行时」与「托管 DB（RDS）」——这两处差异通过环境变量/适配器隔离，不进入业务代码。完整链路（含 RDS、Cloudflare Workers 回源）的验证以 **staging** 为准，本地 dev 保证后端行为与前端逻辑一致。
- **务实建议**：dev 仍建议保留 compose 四服务（含一个本地 `mysql` 容器作为 RDS 的 dev 替代），因为成本最低、可一键销毁；但 `.env.staging` / `.env.prod` **绝不出现** mysql 容器，只出现 RDS 连接串。

### 5.2 三环境拓扑

```mermaid
flowchart LR
  subgraph DEV["dev · 开发机（本地）"]
    direction TB
    d_nginx["nginx :80/:443"] --> d_next["next :3000"]
    d_nginx --> d_strapi["strapi :1337"]
    d_strapi --> d_mysql["mysql :3306（本地容器，仅 dev）"]
    d_vol["本地卷：next_cache / mysql_data / uploads / node_modules"]
  end

  subgraph STG["staging · 测试环境"]
    direction TB
    s_nginx["nginx :8080/:8443"] --> s_next["next :3000"]
    s_nginx --> s_strapi["strapi :1337"]
    s_strapi --> s_rds["华为云 RDS（单实例 · staging 库）"]
    s_vol["独立卷：staging 命名空间 / 匿名化数据"]
  end

  subgraph PROD["prod · 生产（华为云新加坡）"]
    direction TB
    p_strapi["内网 ECS · strapi :1337（Docker 容器，镜像 slhy-cms:runtime 来自 SWR）"]
    p_strapi --> p_rds["华为云 RDS（单实例 · prod 库）"]
    p_elb["华为云 ELB（公网入口，代理到内网 ECS）"] --> p_strapi
    p_vol["独立卷：prod 命名空间 / uploads / OBS 备份"]
  end

  CF["Cloudflare<br/>Workers(Next SSR) · CDN · WAF · TLS(CF 证书) · DNS · DDoS"] -->|"回源取数"| p_elb

  DEV -.->|"同一镜像 tag（后端）/ 同 commit（前端）"| STG
  STG -.->|"门禁通过 → 审批 → 发布镜像"| PROD
```

> Next SSR 运行时落点**已定案（用户告知：Cloudflare Workers）**——Next 部署在 Cloudflare Workers（边缘），**不在 SG ECS 上**；ECS 为**内网节点**，经华为云 ELB 代理（公网入口）。见 5.3。

### 5.3 三环境 → 真实基础设施映射（正视 Cloudflare + SG ECS + RDS）

> 本节直接回答「Strapi 在新加坡 ECS、前端 Next SSR 在 GitHub + Cloudflare、数据库在华为云 RDS」这一真实拓扑如何与「单机编排」统一。

**关键判断（用户告知已定案）**：

- **已定案（用户告知）**：旧站就是 **Next SSR**（Strapi + Next.js + GitHub + Cloudflare），**不是静态页**。因此**不存在「前端从静态托管迁移为 SSR」这一步**；前端 Next SSR + Cloudflare 已是现状，本方案只在现状上补版本治理与流程管控。
- **已定案（用户告知）**：数据库使用**华为云 RDS**（外部托管），**不在 compose 内**；Strapi 以**SWR 镜像 + Docker 发布**（镜像 `slhy-cms:runtime`，走华为云新加坡节点 SWR，见 2.2/ADR-4）。
- **已定案（用户告知）**：Next SSR 部署在 **Cloudflare Workers**（边缘运行时），**不在 SG ECS 上**。接入链路为 **访客 → Cloudflare（DNS/CDN/WAF/TLS/Workers SSR）→ 华为云 ELB → 内网 ECS（Strapi）**：Next 由 Workers 在边缘执行 SSR/ISR，数据取数经 ELB 回源到内网 ECS 上的 Strapi API。

| 角色 | 现状（用户告知） | 本方案动作 |
|---|---|---|
| **GitHub** | 代码仓库（web/strapi/deploy） | **只做代码仓库 + CI 源**（托管与发布由 Cloudflare/ECS 承担） |
| **Cloudflare** | 已代理/托管前端 Next SSR | **承担 Next SSR 运行时**（**Cloudflare Workers**，已定案）：DNS、CDN 缓存、WAF、TLS 终结（**CF 证书，已定案**）、DDoS 防护、Next SSR/ISR 执行 |
| **华为云 ELB** | 负载均衡（公网入口） | **Cloudflare 回源的唯一公网入口**，代理到内网 ECS 的 Strapi；对外仅暴露 Strapi 端口（如 1337/443），ECS 本身无公网 IP |
| **华为云新加坡 ECS** | 跑 Strapi（Docker 容器，镜像 `slhy-cms:runtime` 来自 SWR，内网节点） | 继续跑 Strapi（Docker 容器，镜像来自 SWR），**内网**（经 ELB 代理）；**不跑 Next**；数据库在 RDS，**容器内不跑 mysql** |
| **华为云 RDS** | 数据库 | **单实例**（用户告知），staging / prod 在**同一实例内以独立库 + 独立账号**隔离；**不在 compose 内** |
| **前端形态** | Next.js 服务端（SSR + ISR + 草稿预览 + `/wall`） | **维持现状**，不迁移、不静态导出 |

**三个环境的真实落点**：

| 环境 | 真实基础设施 | 域名 | 数据 | 用途 |
|---|---|---|---|---|
| **dev** | 开发机本地 Docker Compose（`nginx→next→strapi` + 本地 mysql 容器作为 RDS 替代） | `localhost` / `local.tokenocean.test` | 本地 MySQL + 本地 uploads + 种子数据（一次性、可销毁） | 开发线 Agent 写代码自测；应用行为与生产一致 |
| **staging** | **已定推荐（C3，见 ADR-3）**：同一台 SG ECS 上以**独立 compose project（`template-cms-staging`）+ 独立端口 + 独立 ELB 监听器 + `staging` 子域**起步；隔离约束见下。**数据库连华为云 RDS（staging 独立库）**。升级触发条件：出现「staging 抢 prod 资源 / 误操作连坐」实锤时，升级为独立小 ECS | `staging.tokenocean.net`（Cloudflare 灰云/回源，不缓存） | **RDS staging 库** + 独立 uploads；内容用**匿名化快照**（绝不含真实询盘/PII） | 开发线部署验证 + 运营线内容演练 + 门禁（发布锁回归、visual diff、冒烟） |
| **prod** | Cloudflare Workers（Next SSR 边缘）+ 华为云 ELB（公网入口）+ 内网 ECS（Strapi Docker 容器，镜像 `slhy-cms:runtime` 来自 SWR）+ 华为云 RDS（prod 独立库） | `tokenocean.net` + `admin.tokenocean.net`（Cloudflare 橙云/缓存） | **RDS prod 库** + 独立 uploads + OBS 每日备份 | 对外生产 |

> **RDS 划分（用户告知：单实例）**：RDS 只有一个实例；dev 用本地 MySQL（不进 RDS），staging 与 prod 在**同一 RDS 实例内以独立库名 + 独立账号**隔离，杜绝串库；prod 库与 staging 库之间只靠账号权限隔离，无物理隔离，因此 staging 连接串与 prod 连接串须**严格分放**，且迁移/回填操作只准单向（prod → 匿名化 → staging），严禁反向。

**Cloudflare 与 Origin 的分工（关键决策）**：

- **Cloudflare 负责**：DNS、TLS 终结（**CF 证书，已定案**）、DDoS/WAF、静态资源与 HTML 的 CDN 缓存、Bot 管理。
- **Origin（ECS）保留**（继续承担它已具备的能力，这些 Cloudflare 无法替它完成）：
  1. **旧链接 301 迁移 map**（`map $uri $canonical_redirect`）——保留在 nginx 作为**单一权威源**（版本化在 git 里）；Cloudflare Redirect Rules 可作为缓存前的加速，但权威映射仍以 nginx 为准，避免两处漂移；
  2. **admin 子域反代**到 strapi:1337（含 `/uploads` 媒体反代、`client_max_body_size 200m`）；
  3. **容器/进程内路由** next:3000 / strapi:1337。
- **注意（推断，需实测）**：接入链路上真实客户端 IP 穿两层——Cloudflare 回源到 ELB 时用 `CF-Connecting-IP` 头传递，ELB 再转发到内网 ECS 时需保留该头（或由 ELB 正确写入 `X-Forwarded-For`）；Strapi 的 `SERVER_PROXY` 与日志真实 IP 均需据此配置。**证书侧已定案为 CF 证书**，但两层代理下的 IP 信任链（CF → ELB → ECS）需在 staging 实测确认。此点写入 C2（保留，已部分解决）。

### 5.4 数据隔离

| 数据 | dev | staging | prod |
|---|---|---|---|
| 数据库（MySQL） | 本地 MySQL（dev 容器/宿主机），种子库 | 华为云 RDS（staging 独立库，单实例内），匿名化快照 | 华为云 RDS（prod 独立库，单实例内），真实数据 |
| uploads（媒体） | 本地 volume | 独立 volume | 独立 volume + OBS 每日备份 |
| next_cache（ISR） | 本地 volume | 独立 volume | 独立 volume（回退后需主动失效，沿用 A3-1） |
| 询盘/敏感字段 | 禁放真实 PII | **绝不导入真实询盘**（匿名化） | 真实询盘，仅后台可读 |

> 硬规则：**任何环境之间不得共享 `.env`、数据库账号（staging 与 prod 在同一 RDS 单实例内，以独立库名 + 独立账号隔离）、媒体卷**。staging 内容只能来自「匿名化快照 + 种子」，严禁 `transfer` 生产库到 staging（避免真实 PII 落地到测试环境）。
>
> **C8 匿名化快照（已定推荐）**：staging **不导入生产真实数据**，内容来源 =「**种子数据 + 匿名化快照**」。匿名化快照由**一个一次性脚本**完成：用 **prod 只读账号**导出 → 脱敏（去 PII、替换真实公司名/邮箱/手机号）→ 导入 staging 独立库。**脚本由运维（技术负责人）持有并手动触发（默认一次性、按需执行**，如大版本发布前或内容建模变更后）；如需周期性刷新，挂**运维侧定时任务（cron）**而非 CI 自动 job，以控制真实数据的反复导出面。**绝不 transfer 生产库到 staging**，只允许「prod 只读导出 → 脱敏 → 导入 staging」单向路径。

### 5.5 凭据隔离

- 每个环境**独立生成** `WEBHOOK_TOKEN` / `PREVIEW_SECRET` / `STRAPI_PREVIEW_TOKEN` / `APP_KEYS` / `API_TOKEN_SALT` / `ADMIN_JWT_SECRET` / `TRANSFER_TOKEN_SALT` / `ENCRYPTION_KEY` / `JWT_SECRET` / **数据库凭据（dev 用本地 MySQL，staging/prod 用各自 RDS 账号）** / OBS AK/SK。
- 生产 secrets **不进 git**、不进镜像、不进本地 dev 的 `.env`；由 CI Secret Store（如 GitHub Actions Secrets）+ 服务器侧 `.env`（受限读取）持有。
- Agent 令牌（`ai-writer`）**分环境签发**：staging 与 prod 各签一支，可独立轮换/吊销，**绝不共用同一 token**。

### 5.6 一致性保证

- **单一 compose 源（dev/staging 侧）** + 环境覆盖文件（5.1）→ 编排一致；
- **同一镜像 tag（后端 strapi）**（5.1）→ 后端运行时一致；前端以同 commit + 同 worker 版本保证代码一致（Workers 运行时差异由适配器隔离）；
- **CI 在 staging 上跑与 prod 相同的门禁子集**（发布锁最小集合、安全头、SEO 项）→ 行为一致；
- **本地 dev 用 compose 起服务而非 `npm run dev` 裸跑**（用户已确认倾向），但**明确一致性边界**：本地用 mysql 容器替代 RDS、用 Next 容器替代 Workers（见 5.1）。

---

## 六、版本治理与发布/回退流程管控

### 6.1 版本治理粒度（分级建议，ADR 核心）

版本治理**不搞一刀切**，按「变更对象的性质」分四级：

| 层级 | 变更对象 | 版本化方式 | 工具 | 强制程度 |
|---|---|---|---|---|
| **V1 代码/镜像** | `web/`、`strapi/`（含 `schema.json` 组件/内容类型定义）、`deploy/` | **严格语义化版本**（SemVer）+ git tag + **镜像 tag + digest** + CHANGELOG | git + 镜像发布记录 | **强制**（本次补上的核心） |
| **V2 内容条目** | L0/L1 的文章/文案/区块增删排序 | Strapi **原生草稿/发布 + 版本历史（C7，默认假设：社区版无内置内容历史，以「写入审计快照 + 回填」实现，见 6.7）+ 一键还原 + 审计 + 生成标记** | Strapi | **中粒度**（**不做 git 式版本化**，避免过度设计） |
| **V3 站点配置** | `site-config-*`（实体信息、信任信息） | **人工变更 + 审计 + DB 快照/每日备份** | Strapi + 备份 | **快照级**（低频高风险，靠备份兜底） |
| **V4 schema/组件定义** | `strapi/src/components/**/*.json`、内容类型 schema | **随 V1 代码版本化**（schema 文件在 git 里） | git + SemVer | **强制**（schema 变更必须伴随版本号与契约同步） |

**理由**：

- 代码/镜像（V1/V4）是**可重建、可 diff、可精确回退**的产物，值得最严格的版本治理；且 Agent 改代码（L2/L3）是本次安全重点，版本号 + 镜像 tag + digest + 发布历史是「可追踪、可回退」的地基。
- 内容条目（V2）变更高频、量多、且 Strapi 已有草稿/发布 + 历史机制，再叠一套 git 式内容版本化属**过度设计 + 双写漂移风险**。内容回退靠「一键还原 + 内容历史 + 审计」即可（现有方案已有一键还原 + 生成标记）。
- 站点配置（V3）低频但高风险，靠「人工 + 审计 + 快照/备份」最省力且够用，不必为其建细粒度版本链。

> 结论：**版本治理的重心放在代码线（V1/V4），内容线（V2）用 Strapi 原生能力，配置线（V3）用快照兜底。** 三者边界清晰、互不干扰。

### 6.2 语义化版本（SemVer）与变更记录

- **版本号**：单仓单版本（web + strapi + deploy 作为一个整体发布），`MAJOR.MINOR.PATCH`：
  - `MAJOR`：破坏性变更（删除双站/政务皮肤这类大改、不兼容的 schema 变更）；
  - `MINOR`：新增区块、新内容类型、新能力（向后兼容）；
  - `PATCH`：修复、文案微调、安全补丁。
- **基线（C6，已定推荐）**：**首个正式版本 = `v1.0.0`，在「上线切换那一刻」锁定**；上线前一律用 `v0.x.y` + 预发布后缀（`-beta.N` / `-rc.N`）表达「尚未对外」。**治理起点 = `v0.1.0`**：现网 `slhy-cms:runtime` 治理为 SemVer 不可变 tag 时，从**当前 `0.1.0` 起步**（沿用仓库现状版本号，不凭空跳到 `v1.0.0`），后续按 `v0.2.0` / `v0.3.0` … 递增（配套 `-beta.N` / `-rc.N`），直到上线切换那一刻锁定 `v1.0.0`。理由：让「版本号」与「是否对外」语义对齐——`0.x` 表示「未对外/改造中」，`1.0.0` 表示「对外首个正式版」；治理常驻 tag 时沿用现状 `0.1.0` 作为起点，避免历史版本号断层。
- **变更记录**：`CHANGELOG.md` 采用 [Keep a Changelog](https://keepachangelog.com/) 结构（Added / Changed / Deprecated / Removed / Fixed / Security），**每次发布由 CI 半自动生成骨架、人补语义**。schema 变更（V4）在 CHANGELOG 里**单独标注**，便于内容/技术双方识别「这版动了组件定义」。

### 6.3 镜像 tag 策略（替代 v1.1 的「程序包版本策略」）

生产后端是 **SWR 镜像 + Docker 发布**（镜像 `slhy-cms:runtime`，前端走 Workers），故版本治理以「**镜像 tag + digest**」为锚点：

> **⚠️ 当前需治理的点（用户告知，已确认）**：现网镜像名 `slhy-cms:runtime` 的 tag 是 **`runtime`——常驻 tag**，而非带版本号的不可变 tag。用户已确认：**每次发版都会升级/覆盖同一个 `runtime` tag**，因此现网**没有历史版本留痕、无法追踪回退**。本方案要求治理为 **`slhy-cms:vX.Y.Z`** 这类 SemVer 不可变 tag，并同步登记 digest（见下）。治理起点从 **`v0.1.0`** 开始（见 6.2/C6）。

| tag | 用途 | 规则 |
|---|---|---|
| `slhy-cms:vX.Y.Z` | **prod 正式版** | **不可变**，发布后即锁定，**绝不复写**；同时登记 digest |
| `slhy-cms:vX.Y.Z-rc.N` | staging 候选版 | 供门禁验证 |
| `slhy-cms:vX.Y.Z-beta.N` / `-dev` | 本地/集成期 | 仅供 dev/staging，不进 prod |
| `slhy-cms:runtime` / `:latest` | **禁止用于生产** | 常驻 tag 会被覆盖、无版本语义，生产发布必须使用显式带版本号的不可变 tag |

- **镜像标识**：以 **SWR 镜像 digest**（如 `sha256:...`）作为不可变标识，回退以 digest + tag 双锚点为准（防「同名 tag 被误覆盖」）；每次推送在发布记录中同时登记 tag 与 digest（见 6.4）。
- **镜像推送链路**：strapi 镜像由 CI 在受控环境构建 → 推华为云新加坡节点 SWR → ECS 拉取对应 tag 启动容器；前端（next）不推 SWR，走 Workers 部署（版本以 worker 部署标识登记，见 6.4）。
- **保留策略**：SWR 保留**最近至少 3 个正式版本 tag**（与 `aiagent-platform.md` 9.3 一致）；回退目标 = 上一个**已通过门禁的**正式版本 tag（+ 其 digest）。

### 6.4 可追踪发布历史

每次 prod 发布产出一条**发布记录（Release Record）**，落在 `releases/` 或单文件 `releases/manifest.json`（版本化在 git）：

```jsonc
{
  "version": "v1.2.3",
  "commit": "9f8e7d6...",              // 发布锚点（git SHA）
  "strapi_image": "swr.ap-southeast-3.myhuaweicloud.com/tokenocean/slhy-cms:v1.2.3",  // SWR 镜像（tag 不可变）
  "strapi_digest": "sha256:...",         // 镜像 digest（不可变标识，回退锚点）
  "next_worker": "tokenocean-web@v1.2.3", // 前端 Workers 部署标识/版本（非 SWR 镜像）
  "db_snapshot": "rds-prod-pre-v1.2.3.sql",           // 发布前 DB 快照（如需）
  "kind": "code",                        // code | code+schema | content | config
  "schema_changed": true,                // V4：是否动了组件/内容类型 schema
  "rollback_to": "v1.2.2",               // 回退目标版本
  "approved_by": "技术负责人",            // G4 发布审批人
  "deployed_at": "2026-12-17T10:00:00Z"
}
```

> 发布历史 = **git tag（锚点）+ CHANGELOG（语义）+ manifest.json（机器可读）** 三者合一。回退时凭 `rollback_to` + 镜像 tag/digest（后端）+ worker 版本（前端）一步定位，不再凭记忆。

### 6.5 代码发布流水线（开发线）

```mermaid
sequenceDiagram
  autonumber
  participant A as 开发线 Agent
  participant G as Git(GitHub)
  participant CI as CI(GitHub Actions)
  participant R as 镜像仓库 SWR(新加坡)
  participant S as Staging
  participant T as 技术(人)
  participant P as Prod(SG ECS + Cloudflare + RDS)

  A->>G: 读契约 → 改代码 → 开 feature 分支 → PR
  G->>CI: PR 触发
  CI->>CI: 类型·lint·测试(31)·构建·契约同步·残留词
  CI-->>G: 门禁结果(失败即阻断)
  G->>T: 请求必需评审(上线前全部 L2/L3; 上线后 L3)
  T->>G: 复核 → 合并 main
  G->>CI: main 触发
  CI->>CI: 计算 SemVer → 生成 CHANGELOG → 构建并推送 strapi 镜像 slhy-cms:vX.Y.Z-rc.N
  CI->>R: 推送镜像 + 登记 digest(vX.Y.Z-rc.N)
  CI->>S: 部署 staging(拉取镜像 tag → 起容器)
  CI->>S: 门禁(发布锁回归/visual diff/冒烟/安全头)
  S-->>T: staging 验收结果
  T->>CI: 发布审批(G4) → 打正式版本 vX.Y.Z(不可变 tag)
  CI->>R: 推送 slhy-cms:vX.Y.Z + 登记 digest + manifest
  CI->>P: 拉取镜像 → 替换容器 → restart → 冒烟(strapi 后端)
  CI->>CI: 写发布历史(CHANGELOG + manifest + git tag)
```

### 6.6 内容发布流水线（运营线）

```mermaid
sequenceDiagram
  autonumber
  participant O as 运营线 Agent
  participant M as MCP 工具层
  participant C as Strapi
  participant E as 编辑(人)
  participant W as 前台(Next)

  O->>M: list_components(读契约)
  M->>C: 读契约/读草稿
  O->>M: 写草稿(文章/文案/区块增删排序)
  M->>C: POST/PUT(ai-writer 令牌)
  C->>C: 服务端强制落为草稿 + 审计 + 生成标记
  C-->>M: publishedAt=null(草稿)
  O->>E: 提请预览确认
  E->>C: 后台预览(预览模式, no-store)
  E->>C: 点 Publish(发布锁: 唯一人审卡点)
  C->>W: webhook → 缓存失效
  W->>W: 按需再生成(前台数秒内更新)
```

> 内容回退不在本流程图，见 6.7：由编辑在后台「一键还原 + 重新发布」，**不涉及服务重启**。

### 6.7 代码回退 vs 内容回退（边界）

| 维度 | 代码回退（开发线） | 内容回退（运营线） |
|---|---|---|
| **触发** | 新版本部署后出问题（5xx、功能回归） | 内容误发布、AI 生成内容有误 |
| **做法** | 回退到上一版**镜像 tag**（凭 `rollback_to` + 镜像 tag/digest）→ 切回容器 → **主动刷新 ISR 缓存**（缓存跨版本保留，沿用 A3-1 口径） | Strapi 后台「一键还原」到上一版 + 重新发布 |
| **时间目标** | ≤60 秒，期间 5xx = 0（沿用 A3-1） | ≤10 秒前台恢复旧版本（沿用 A3-1） |
| **是否重启** | 是（切换镜像 tag + 容器重启） | **否**（纯内容，不动服务） |
| **数据库结构变更** | **不可自动回退**：发布前做 DB 快照，回滚代码需配套恢复快照（沿用 A3-1） | 不涉及 |
| **版本锚点** | git tag + 镜像 tag + digest | Strapi 版本历史（C7 默认假设：审计表全量字段快照）/ 一键还原 + 审计 |
| **审批** | 技术（回退也是发布，走 G4 审批或「紧急回退」快速通道） | 编辑（回退后仍需 Publish） |

> **核心边界**：代码回退是「**切镜像 tag**」，内容回退是「**换内容并重新发布**」——二者**互不耦合**：回退代码不动内容，回退内容不动代码。这是把「代码版本」与「内容版本」分开治理（6.1）的直接收益。

> **C7 内容历史（已定推荐 + 默认假设）**：内容回退采用「**Strapi 原生草稿/发布 + 版本历史 + 一键还原 + 审计 + 生成标记**」组合。对「Strapi 5.49 社区版是否原生内置内容历史」这一不确定点，**默认假设 = 社区版无内置内容历史（实施时验证，非阻塞决策）**；据此，一键还原的实现方式为：**写入时在审计表（或独立内容快照表）留存全量字段快照，还原时回填该快照 + 重新发布**。若实施时验证发现 5.49 原生已带版本历史，则直接复用原生能力、去掉自建快照表——二者不影响对外行为，只影响实现成本。此假设**已收敛、不阻塞**，工程师在 A1-2 实测后按「原生可用 → 复用；不可用 → 审计快照回填」二选一落地即可。

### 6.8 审批流 / 门禁（全链路）

| 门禁 | 作用点 | 谁/什么把关 | 失败后果 |
|---|---|---|---|
| **G1 PR 必需评审** | 开发线合并前 | 技术（人）；上线前覆盖全部 Agent 代码，上线后 L3 始终、L2 靠 visual diff | 阻断合并 |
| **G2 CI 门禁** | 开发线 PR/main | 自动：类型、lint、31 测试、构建、契约同步、残留词 | 阻断合并 |
| **G3 staging 验收** | 部署 staging 后 | 自动：发布锁最小集合、visual diff、冒烟、安全头、SEO | 阻断进 prod |
| **G4 发布审批** | prod 部署前 | 技术（人）：确认版本号、CHANGELOG、回退预案 | 阻断部署 |
| **G5 prod 冒烟 + 告警** | prod 部署后 | 自动：健康检查、5xx、容器重启、webhook 失败告警 | 触发告警/回退 |
| **GC1 预览确认** | 内容发布前 | 编辑（人）：预览草稿 | 草稿不回显 |
| **GC2 Publish（发布锁）** | 内容发布 | 编辑（人）后台会话 + 服务端强制草稿 | 草稿不上线 |

> 四条硬门禁（G1/G2/G3/G4）构成开发线的「不可绕过的质量闸」；两条内容门禁（GC1/GC2）复用了现有发布锁，不新增。

---

## 七、与现有方案的衔接（本方案在哪一层，不推翻什么）

| 已有结论（`aiagent-platform.md` / `plan.md`） | 本文立场 |
|---|---|
| 发布锁（服务端强制草稿、显式发布 403、无草稿态类型禁写、密钥缺失即失败） | **完整沿用**，作为运营线 Agent 的主闸（4.3） |
| 护栏 1–5（发布锁、审计、幻觉三层、Prompt injection、成本） | **完整沿用**，按线差异化工具面（4.4） |
| L0–L3 介入边界、L2 两段式（visual diff 前后）、高风险文件升 L3 | **完整沿用**，作为开发线 Agent 的分级 |
| RBAC 四类凭据（`ai-writer` / `ai-ops` / Editor / preview-reader） | **沿用**，仅把「Agent」再细分两线（4.2） |
| A0–A4 分期、单站改造、CI 硬前置 | **沿用**，本方案给 CI 补「版本化 + 镜像 tag 治理 + 发布历史」（对应 A0-3 / A3-1 的扩写） |
| 「单机四服务，nginx 唯一入口」假设 | **修正**为「Cloudflare 边缘（Next SSR）+ SG ECS（Strapi）+ 华为云 RDS」（5.3） |
| 「本地 npm dev」的隐式开发形态 | **升级**为「本地 compose 起服务 + 连本地 MySQL，一致性边界见 5.1」（用户已确认倾向，5.1/5.6） |
| 发布方式「替换镜像重启」 | **回到**「SWR 镜像发布 + SemVer + 镜像 tag/digest + manifest 发布历史 + 分级回退」（第六节），并把现网 `slhy-cms:runtime` 常驻 tag 治理为不可变版本 tag |

**本方案的定位**：是 `aiagent-platform.md` 的**补充层**（环境工程 + 版本治理 + 拓扑修正），也是 `plan.md` 的**任务增补来源**。落地时对应到计划中的任务：

| 本方案新增/演进项 | 落在 plan 的任务 |
|---|---|
| CI 版本化（SemVer 计算、CHANGELOG 生成、manifest 登记、镜像 tag/digest 登记、推送 SWR） | 扩写 **A0-3**（CI 流水线） |
| 发布/回退 runbook 的版本治理（镜像 tag 策略、digest 登记、回退锚点、发布历史） | 扩写 **A3-1**（发布与回滚 runbook） |
| 多环境配置（`.env.<env>` + 三环境数据/凭据隔离 + RDS 接入） | 新增 **环境工程任务**（建议并入 A0-3 或 A3-1，由 PM 定） |
| 本地 compose 起服务开发（mysql 容器替代 RDS，替代裸 `npm dev`） | 新增 **开发环境任务**（建议 A0-3 前置或并入 A1 底座） |
| Cloudflare 边缘（CF 证书已定案）+ Origin IP 信任 + RDS/SWR 镜像发布适配 | 新增 **拓扑适配任务**（建议并入 A3-3 切换演练） |

> 本文**不重新排期、不重写任务清单**，只给出「应落在哪些任务」的映射，具体任务拆分由 PM（主理人）裁决。

---

## 八、关键决策点（ADR 风格）

> 以下为本文新增的关键决策，供评审拍板。每个给「推荐 + 理由 + 备选 + 代价」。

### ADR-1：版本治理粒度（分级）

- **推荐**：四级分级（V1 代码 SemVer 强制 / V2 内容 Strapi 原生 / V3 配置快照 / V4 schema 随代码）——见 6.1。
- **理由**：代码可精确重建回退，值得最严治理；内容高频且已有原生草稿/发布 + 历史，再叠 git 式版本化是过度设计；配置低频高风险用快照最省力。
- **备选**：内容也纳入 git 式版本化（如导出 JSON 进仓）——被否，双写漂移 + 收益低。

### ADR-2：环境数量

- **推荐**：**3 个持久环境**（dev / staging / prod）+ 可选「per-PR 临时预览环境」（CI 内临时起，验收即销毁，不常驻）。
- **理由**：3 环境满足「本地→测试→发布」闭环的最小闭环；per-PR 预览按需增，不常驻以控成本。
- **备选**：staging 再拆「代码集成环境 / 内容 UAT 环境」两套（4 环境）——**暂不采用**，仅当 staging 上两线交叉污染成为现实问题时再拆（见 ADR-6）。

### ADR-3：staging 落点（C3，已定推荐）

- **推荐（默认）**：staging 落在**同一台 SG ECS 上的独立 compose project（`template-cms-staging`）+ 独立端口 + 独立 ELB 监听器 + `staging` 子域**，**不新增独立小 ECS**。
- **理由**：现状已是「内网 ECS + ELB + SWR 镜像发布」，复用同一台 ECS + 同一 ELB 即可起步，成本最低、无需新增机器与网络；隔离靠「独立 project / 独立端口 / 独立容器名 / 独立 volume / 独立 network 命名空间 / 独立 `.env` / RDS staging 独立库 + 独立账号 / 镜像用 `-rc.N` tag」实现，与 prod **不串库、不抢资源、不误操作连坐**。
- **隔离约束（硬要求）**：与 prod 分属不同 compose project 与不同 network，容器名加 `staging` 前缀，端口与 prod 错开；**绝不共享 `.env`、RDS 账号、媒体卷、镜像 tag**；staging 拉的是 `slhy-cms:vX.Y.Z-rc.N`，prod 拉的是 `slhy-cms:vX.Y.Z`，二者 tag 不同，杜绝「staging 演练误触 prod 发布」。
- **升级触发条件**：若 staging 与 prod 出现**资源争抢**（CPU/内存/IO 抢占）或**误操作连坐**（如误停 prod 容器、误改 prod 卷）的实锤，再升级为**独立小 ECS**（小规格即可）。在此之前不额外加机器。
- **代价**：起步零新增机器，仅在同机内隔离（隔离强度为逻辑隔离，非物理隔离）；升级到独立 ECS 时才产生机器开销。

### ADR-4：SWR 镜像仓库（新加坡）——已定案，重心转为「镜像 tag 治理」

- **现状（用户告知，已定案）**：后端 Strapi **用 Docker 发布**，镜像走**华为云新加坡节点的 SWR 镜像仓库**，镜像名为 **`slhy-cms:runtime`**；数据库用华为云 RDS；前端 Next 跑 Cloudflare Workers。**不存在「程序包 vs 镜像」的二选一**——现状就是 SWR 镜像发布（v1.1 曾误记为「程序包发布」，本版已再更正）。
- **已定案结论**：**维持 SWR 镜像 + Docker 发布**，本 ADR 的重点从「选型」转为「**镜像 tag 治理**」——把 `runtime` 常驻 tag 改为 SemVer 不可变 tag + digest 登记 + 保留策略（见 6.3/6.4）。
- **理由**：现状已是镜像化、且在运行，无需引入「迁移到镜像发布」的改造；真正风险在 tag——`runtime` 是常驻 tag（**用户已确认：每次发版都覆盖升级同一个 tag**），导致**无版本号、无发布历史、回退不可追踪**。治理 tag 即可低成本获得不可变性与可回退。
- **关于「是否需要为多副本/K8s 做镜像化」的说明**：**现状已是镜像化**，因此「镜像化」这一前置已被满足；未来若要**多副本、自动扩缩容、K8s**，只需在现有 SWR 镜像 + Docker 基础上补编排（如华为云 CCE/K8s），**无需再做一次「程序包 → 镜像」迁移**。
- **代价（治理 tag）**：需 CI 改「推常驻 tag」为「推 SemVer 不可变 tag」；需在 SWR 建立 digest 登记与保留策略（保留最近至少 3 版）；首次切换时需确认 `runtime` 常驻 tag 的历史版本是否仍可找回（关系到回退，见 C10）。

### ADR-5：CI/CD 承载（C5，已定推荐）

- **推荐（默认）**：**GitHub Actions，两段式 runner**——
  1. **构建段（默认用托管 runner，`ubuntu-latest`）**：类型、lint、31 测试、构建 Next、**构建 strapi 镜像并推华为云新加坡 SWR**、生成 CHANGELOG / manifest / git tag；
  2. **部署段（默认用自托管 runner）**：拉取镜像到内网 ECS → 替换容器 → restart → 冒烟（仅当运维未打通「托管 runner → ELB/跳板机 → ECS」的受限部署通道时启用）。
- **理由**：
  - **托管 runner 够用且免运维**：SWR 新加坡节点有**公网 endpoint**，推镜像不需要进华为云内网；**镜像构建不需要访问 RDS**（RDS 只在容器运行时连接，构建期不连）；`ubuntu-latest` 资源足以支撑 strapi 镜像构建；GitHub Actions Secrets 存储密钥、仅注入 CI 进程，不进仓库/镜像。
  - **内网 ECS 必须自托管 runner 或跳板通道**：ECS 为**内网节点（无公网 IP）**，托管 runner 无法直达部署；故「部署/冒烟」这一步由自托管 runner 承担，或由运维打通受限部署通道。
- **自托管 runner 部署位置与网络可达性要求**：部署在**华为云新加坡 VPC 内的一台小规格 ECS**，需满足——① 可 SSH 到内网 ECS（部署目标）；② 可达 SWR（内网 endpoint 或公网 endpoint）；③ 可达 RDS（用于部署后冒烟）。自托管 runner **只跑「部署/冒烟」job**，不跑通用构建，以缩小攻击面与控制密钥暴露面。
- **密钥安全**：SWR 推送凭据、ECS 部署凭据、RDS 凭据一律存 **GitHub Actions Secrets**，按 job 最小授权（构建 job 只持 SWR 推送、部署 job 只持 ECS/RDS），**不进仓库、不进镜像、不进 Agent 本地 `.env`**。
- **降级/触发条件**：若运维打通「托管 runner → ELB/跳板机 → ECS」的受限部署通道，可去掉自托管 runner、全部用托管 runner；否则维持「托管（构建）+ 自托管（部署）」两段式。
- **代价**：自托管 runner 需一台小规格 ECS 及其运维；若全部托管则需运维额外打通部署通道。

### ADR-6：两线是否拆分 staging

- **推荐**：**先共享一个 staging**，靠「凭据隔离 + 门禁」约束；**设定拆分触发条件**——若 staging 上出现「开发线部署与运营线内容演练互相踩踏」的实锤（如部署覆盖了演练内容、演练误触发门禁），再拆为 staging-code / staging-content。
- **理由**：先简后繁，避免过早引入第四环境；拆分条件客观可判，不拍脑袋。

### ADR-7：Cloudflare 在拓扑中的角色

- **推荐**：Cloudflare 为**边缘层 + Next SSR 运行时**（DNS/CDN/WAF/TLS/DDoS + Cloudflare Workers 执行 SSR/ISR），证书侧已定案为 **CF 证书**；前端 Next SSR 已是现状，**不做静态导出、不做 SSR 迁移**。
- **理由**：用户已确认旧站就是 Next SSR + Cloudflare，且 **Next 部署在 Cloudflare Workers**（用户告知）；脚手架核心能力（ISR 按需再生、草稿预览、`/wall` 实时）由 Workers 边缘运行时承载，无需静态导出。Origin 只剩 ECS 上的 Strapi（Docker 容器，镜像 `slhy-cms:runtime` 来自 SWR）。
- **注意（推断，需实测）**：Cloudflare Workers 承载 Next SSR 的具体适配方式（`@opennextjs/cloudflare` 或 Next-on-Pages 等适配器）以及「草稿预览 / ISR 标签失效 / `/wall` 轮询」在 Workers 上的等价实现，需在实施时验证，可能与纯 Node 运行时存在差异。

---

## 九、风险与待确认项

### 9.1 待确认项与已收敛决策（C3/C5/C6/C7/C8 已由架构师定推荐）

| # | 待确认项 | 影响 | 建议提供方 |
|---|---|---|---|
| C1 | ~~当前「前端 GitHub + Cloudflare」是旧站静态页，还是已有 Next 服务端渲染？~~（**已定案**：旧站即 Next SSR，见 2.2/5.3） | 已解决 | — |
| C2 | **Cloudflare → ELB → 内网 ECS 的 IP 信任链**：接入链路已定案（DNS→CF→ELB→内网 ECS），证书侧已定案为 CF 证书；仍待确认两层代理下真实客户端 IP 的传递（CF 的 `CF-Connecting-IP` 头 → ELB 保留/改写 → Strapi `SERVER_PROXY` 与日志取真实 IP） | 安全头、日志、Strapi `SERVER_PROXY` | 运维 |
| C3 | ~~staging 落点（二选一）~~ **已定推荐**：同一台 SG ECS 上独立 compose project（`template-cms-staging`）+ 独立端口 + 独立 ELB 监听器 + staging 子域；出现资源争抢/误操作连坐实锤时升级独立小 ECS（见 ADR-3/5.3） | 已收敛（实施时可微调） | — |
| C4 | ~~镜像仓库选型（SWR vs GHCR）~~（**已定案：华为云新加坡节点 SWR 镜像仓库**，见 ADR-4） | 已解决 | — |
| C5 | ~~CI 平台与 runner（二选一）~~ **已定推荐**：GitHub Actions 两段式——构建/推镜像用托管 runner（`ubuntu-latest`），内网 ECS 部署/冒烟用自托管 runner（部署在华为云新加坡 VPC 内小 ECS，网络可达 ECS/SWR/RDS）；若打通「托管 runner → ELB/跳板机 → ECS」通道可去掉自托管（见 ADR-5） | 已收敛（实施时可微调） | — |
| C6 | ~~版本基线~~ **已定推荐**：治理起点 `v0.1.0`（沿用现状 0.1.0），上线切换那一刻锁定 `v1.0.0`，上线前用 `v0.x.y` + `-beta.N`/`-rc.N`（见 6.2/6.3） | 已收敛（实施时可微调） | — |
| C7 | ~~内容历史能力实测~~ **已定推荐 + 默认假设**：内容回退 = Strapi 原生草稿/发布 + 版本历史 + 一键还原 + 审计 + 生成标记；**默认假设社区版无内置内容历史**，用「审计全量字段快照 + 回填」实现一键还原（**实施时验证，非阻塞**）（见 6.1/6.7） | 已收敛（默认假设待 A1-2 验证） | — |
| C8 | ~~staging 匿名化快照来源~~ **已定推荐**：staging 不导入生产真实数据，内容 = 种子数据 + 匿名化快照；脚本由**运维（技术负责人）持有、手动触发（默认一次性、按需）**，仅「prod 只读导出 → 脱敏 → 导入 staging」单向，**绝不 transfer 生产库到 staging**（见 5.4） | 已收敛（实施时可微调） | — |
| C9 | ~~Next SSR 运行时托管落点：回源到 ECS 还是 Workers/Pages~~ **已定案（用户告知：Cloudflare Workers）**；剩余 Next Workers 适配（opennextjs/cloudflare 等）与草稿预览/ISR//wall 的等价实现待实施时验证 | 已定案落点，实现细节待验证 | 工程师（实施时） |
| C10 | **SWR 历史 digest 保留与保留策略**：`runtime` 常驻 tag 每次覆盖升级**已确认**（用户告知），因此现网无历史版本可回退；治理前仍需运维确认——SWR 是否开启了镜像/tag 保留策略、被覆盖的历史 digest 是否还能找回，以确定「治理生效后」从哪个时间点起才真正具备可回退能力 | 6.3 tag 治理、6.7 回退、ADR-4 代价 | 运维 + 技术 |
| C11 | ~~RDS 三环境划分：staging 与 prod 是否独立实例~~ **已定案（用户告知：RDS 单实例）**，staging/prod 以同实例内独立库 + 独立账号隔离；剩余网络访问策略仍待确认 | 5.3/5.4 数据隔离强度 | 运维 + 技术 |

> **收敛说明（v1.7）**：C3/C5/C6/C7/C8 五条已由架构师**直接给出推荐默认值**（见上表与 ADR-3/ADR-5/6.2/6.3/6.7/5.4），不再要求用户拍板；实施时可按实际情况微调。**仍真正需要运维/技术侧外部事实确认的只有两类**：① **C2**（Cloudflare → ELB → ECS 两层代理下的真实客户端 IP 传递，需在 staging 实测）；② **C10**（SWR 是否开启镜像/tag 保留策略、被覆盖的 `runtime` 历史 digest 是否仍可找回，决定「治理生效后从哪个时间点起才真正具备可回退能力」）。此外 **C7 的「5.49 是否原生内置内容历史」** 为默认假设，由工程师在 A1-2 实测验证（非阻塞）。

### 9.2 风险

| 风险 | 等级 | 缓解 |
|---|---|---|
| Cloudflare → ELB → 内网 ECS 两层代理导致 IP 信任/缓存行为不符预期（证书已定案 CF，风险集中在 IP 信任） | 中 | C2 提前确认；staging 上先跑通「Cloudflare 灰云→橙云」逐步切换 |
| 本地 compose（mysql 容器 / Next 容器）与生产（RDS + SWR 镜像 + Workers）形态不一致，导致「本地好的」在 prod 出问题 | 中 | 明确一致性边界（5.1）；后端已同栈镜像，把「完整链路验证」上移到 staging（连 RDS + SWR 镜像 + Workers） |
| 三环境凭据/数据多、易错配（RDS 单实例内 staging/prod 仅靠账号权限隔离，无物理隔离） | 中 | 单一 compose 源 + 环境覆盖文件 + CI 静态断言（`grep TODO`、`:?` 缺失即失败）；staging/prod 数据库账号严格分放，迁移只准单向 prod→匿名化→staging |
| 版本治理引入的流程开销 | 低 | CI 半自动生成 CHANGELOG/version，人只补语义 + 点审批 |
| staging 两线交叉污染 | 低（先共享） | ADR-6 设客观拆分触发条件 |

---

## 十、落地顺序建议（非任务清单，供 PM 裁剪）

1. **先补版本化地基**（并入 A0-3）：CI 计算 SemVer、生成 CHANGELOG、构建并推送 strapi 镜像到 SWR、登记镜像 tag/digest、写 manifest；
2. **再落多环境**（新增环境工程任务）：三套 `.env` + 三环境数据/凭据隔离 + RDS 接入（staging/prod 连 RDS，dev 用本地 MySQL）；
3. **同步做拓扑适配**（并入 A3-3）：Cloudflare 边缘（CF 证书已定案）+ Origin IP 信任 + RDS/SWR 镜像发布适配 + 旧链接 301 权威源确认；
4. **上线后**：运营线 Agent（A2-1）在 staging + prod 双环境签发独立 `ai-writer` 令牌，按 4.2 凭据矩阵收口。

---

> 本文以 `templatestrapicli` 脚手架实况（已核实）与用户告知事实（用户告知）为据，推断处已逐条标注。评审通过后，落地映射（第七节表格）交由 PM 折入 `docs/plan.md`。
