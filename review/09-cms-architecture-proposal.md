# 09 · CMS 内容发布方案（架构师 · 高见远）

2026-12-17 ｜ 落实评审 P0-C1/C2/B1、P1-5 ｜ 红线：真实联系人/底价绝不进静态层

## 一、选型结论

**CMS：Strapi v5 社区版，自托管（SQLite 起步）。**

| 候选 | 非技术运营后台 | 资源占用 | License | 结论 |
|---|---|---|---|---|
| **Strapi v5** | 最成熟：可视化编辑、draft/publish 开关、内置 webhook、邮件插件、RBAC | 中（约 0.6G 内存） | 社区版免费开源 | ✅ 主选 |
| Payload v3 | MIT、Next 原生，但 schema 即代码，改结构需开发 | 较低 | MIT | 备选 |
| Directus | 界面好，库表即模型 | 中 | BSL 1.1（营收超限付费） | ❌ 商用许可风险 |

**前端形态：路线 B，迁移 Astro。**
- A）原生 SPA 构建期预渲染：需把定制渲染器抽离 DOM，成本≈重写而收益止步 SEO；文章仍是段落数组，运营无法富文本编辑。
- **B）Astro ✅**：内容站最佳实践。**390 行 CSS 近 100% 复用**（模板输出相同 class 的 DOM 结构）；309 行 app.js 中导航/画廊/地图钉/墙轮播/筛选约 150 行以原生 `<script>` 岛屿保留，表单重写为 fetch 提交；自带 sitemap、默认零 JS、构建 <1 分钟。
- C）Next.js SSG：RSC 心智与体积过重，低频内容站得不偿失。

## 二、系统架构

```mermaid
flowchart LR
  subgraph SG1["服务器（2C4G，单机）"]
    CMS["Strapi v5 后台：编辑/审核/webhook（独立子域+IP白名单）"]
    Build["webhook-receiver：astro build + rsync"]
    Rel["releases/ 原子 symlink 切换，保留 5 版"]
    NX["nginx：静态站+安全头+限流；/api/public 反代微缓存 60s"]
    DB[("SQLite")]
  end
  Ed["运营"] -->|"编辑/审核/发布"| CMS
  CMS --- DB
  CMS -->|"publish webhook"| Build --> Rel --> NX
  V1["访客"] --> NX
  V2["访客"] -->|"POST 询盘/供需提交"| NX -->|"限流+蜜罐"| CMS
  V3["大会墙 /wall"] -->|"fetch /api/public/wall"| NX
```

一句话：**Strapi 负责编辑/审核/webhook，Astro 构建期拉 published 数据生成全静态 path 路由站，nginx 静态服务 + /api/public 反代（60s 微缓存）支撑供需墙准实时；构建产物原子切换，秒级回滚。**

## 三、三类内容链路

**1. Insights 文章**：content type `articles`（slug/标题/富文本/署名/日期/关联 listing）。运营编辑 → Publish → webhook 触发 `astro build`（<1 分钟）→ rsync 原子上线。构建期只拉 `publicationState=live`，草稿不入站；slug 即 `/insights/{slug}`，后台校验唯一。

**2. 供需发布（审核流）**：访客表单 POST `/api/public/listing-submissions`（公共角色仅 create）→ 入库为**草稿** + 邮件通知运营 → 后台审阅、脱敏编辑、点 Publish → webhook 重建，/market 静态页更新。
- **墙实时性**：推荐**运行时 fetch** 而非低频构建——/wall 页加载时 fetch `/api/public/wall`（Strapi 自定义 controller，仅返回白名单字段），nginx proxy_cache 60s + limit_req。审核发布后 **≤60s 上墙**，会展现场不等构建。
- **脱敏边界**：`listings` 的联系人/渠道/底价/内部备注字段标 `private:true`——Strapi REST 层即不下发，构建页与 wall 端点天然拿不到；提交侧提示勿填敏感信息，后台人工二次脱敏；集成测试断言响应无敏感字段。

**3. 询盘表单（换 mailto）**：content type `inquiries`（topic/表单 JSON/ip/ua），7 类入口共用，公共角色不可读。lifecycle afterCreate → 邮件插件（SMTP→BD@）通知运营。反垃圾：蜜罐字段 + ≥3s 时间陷阱 + nginx limit_req（10r/m/IP），M3 可选 Turnstile。mailto 保留为兜底次按钮（B1 要求并存）。

## 四、路由迁移（P0-C1 正解）

| 旧 hash | 新 path |
|---|---|
| #home、#products | / 、/products |
| #factory … #enterprise | 同名 path |
| #global[/{region}] | /global[/{region}] |
| #market[/{region}] | /market[/{region}] |
| #project/{i} | /market/listing/{slug}（CMS 存 legacyIndex 映射） |
| #wall | /wall |
| #insights、#read/{slug}、#library | /insights、/insights/{slug}、/library |
| #partners、#company、#privacy | 同名 path |
| #contact/#capacity/#site/#inquiry/#pilot | /contact、/contact/{capacity,site,pricing,pilot} |
| #partnership[/{focus}] | /contact/partnership[/{focus}] |
| #intro/{i} | /contact/introduction/{slug} |
| #post | /market/submit |

- **旧链接兼容**：fragment 服务器不可见、无法服务端 301——base layout 内置 **boot shim 永久保留**：命中旧 hash 即 `location.replace(新path)`，二维码（/#post 等）不失效。
- **sitemap/canonical/JSON-LD 全在 Astro 构建期生成**：@astrojs/sitemap（lastmod 取 CMS updatedAt）；每页 canonical；layout 注入 Organization+WebSite，文章页 Article，产品/列表页 BreadcrumbList；robots.txt 声明 sitemap。
- **nginx 要点**：`try_files $uri $uri.html $uri/ =404`；HTML no-cache（新版即生效）、指纹资源 immutable 1y；安全头一套下发（CSP `img-src 'self' data:`、nosniff、XFO DENY、Referrer-Policy、确认 gateway 全 HTTPS 后开 HSTS）＝修 D1；/api/public 单独 location：proxy_cache 60s + limit_req；**Strapi /admin 不在主域代理**，独立子域 + IP 白名单 + 2FA。

## 五、实施计划

**M1 核心链路（3-4 天，旧站不动，独立可上线）**
- T1.1 Strapi 部署 + 建模（articles/listings/inquiries/listing-submissions）+ 权限/邮件/webhook（依赖：无）
- T1.2 content.js→CMS 导入脚本；由 CMS 生成数据文件替换 content.js，旧站照常渲染（依赖 T1.1）
- T1.3 app.js 局部改造：7 类表单与 #post 改 fetch 提交、wall() 改 fetch 端点（顺修 E2 越界 bug）（依赖 T1.1/T1.2）
- 验收：后台发布文章 ≤3 分钟线上生效；表单提交后台可见+邮件到达；审核后 ≤60s 上墙。

**M2 Astro + SEO 迁移（5-7 天）**
- T2.1 Astro 骨架 + 10 个页面移植，构建期取数（依赖 T1.2）
- T2.2 path 路由 + boot shim + sitemap/canonical/JSON-LD/OG（依赖 T2.1）
- T2.3 nginx 重写 + 原子发布流水线 + 回退脚本（依赖 T2.1，与 T2.2 并行）
- 验收：curl 任意 path 返回含正文 HTML；全部旧 # 链接落新路由；GSC 提交 sitemap 通过；Lighthouse SEO ≥95。

**M3 打磨（3-5 天）**
- T3.1 草稿预览、发布通知、每日备份 + 恢复演练（依赖 M2）
- T3.2 Turnstile、GA4 事件（form_submit/cta_click）、图片压缩 lazy/srcset、缓存版本化（依赖 M2）
- 验收：GA4 收到表单事件；备份演练恢复成功；垃圾提交≈0。

**服务器资源**：最低 2 vCPU / 4G RAM / 40G SSD（Strapi + 构建同机，SQLite 起步；增长后 Postgres 或拆机）。Node 20 LTS。

**最大风险与回退**：CMS+框架+路由一次性变更窗口大 → M1 独立上线兜底；M2 构建在 tmp 目录，成功才 symlink 原子切换，失败自动保持旧版；boot shim 永久保留。次风险：Strapi 管理端暴露 → 白名单代理 + 独立子域 + 2FA；wall 端点数据泄漏 → private 字段 + 白名单 controller + 集成测试三重防线。
