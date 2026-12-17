# Token Ocean 国际门户 v3.1 — SEO/GEO 专项评审报告（严过关 · QA）

评审对象：/Users/wxd/Downloads/TokenOcean_Portal_v3.1_Deploy/public/（目标站 https://tokenocean.net/，英文 B2B，GPU 算力/推理服务）。仅评审，未改动任何被评审文件。

## 一、本地运行验证（实测数据）

| 项目 | 结果 |
|---|---|
| SHA256 校验 | `shasum -a 256 -c SHA256SUMS.txt`：18 个文件全部 OK |
| 首页 `/` | 200，3403B |
| style.css?v=3.1.0 | 200，35449B |
| app.js / content.js | 均 200（31569B / 15286B，合计约 47KB 未压缩） |
| art/sea.webp / brand.png | 均 200（167028B / 66270B） |
| sitemap.xml / robots.txt / favicon.ico / apple-touch-icon.png | 全部 404 |
| 无头 Chromium 渲染（Playwright 1.66） | 桌面 1440×900 与移动 390×844 正常 |
| 首页 DOM | h1=1（"Connect Global Compute, Fuel the Future of Intelligence"）、h2=8、渲染词量约 255 |
| 动态 title | #market→"Market Connect | Token Ocean"、#factory→"Token Factory | Token Ocean"、#read/economics→文章标题，均正确且各路由 h1 唯一 |
| console 错误 / 失败请求 | 0 / 0 |
| img alt 属性 | 渲染后 6 张图全部有 alt 属性（含装饰图空 alt） |

**结论：包完整性、静态资源服务、JS 渲染均通过；404 项均为缺失的 SEO 基础设施（见下）。**

## 二、SEO 评审

### P0（上线阻断级）

**P0-1 hash 路由 + CSR-only，核心页面搜索引擎不可见**
- 证据：index.html 仅 30 行，`<main>` 为空，全部内容由 app.js 按 `location.hash` 注入；README 亦写明"无需单页路由重写"。
- 影响：Google 虽能渲染 JS，但 `#/market`、`#/read/economics` 这类 hash 片段不作为独立 URL 索引（#! AJAX crawling scheme 2015 年已废弃）；5 个产品页、12 条 Market 机会、5 篇站内简报对搜索引擎几乎不存在，商业页面的自然搜索获客≈0。
- 建议：迁移 History API + path 路由（`/#factory` → `/factory`），服务端 rewrite 到 index.html（nginx `try_files $uri /index.html;`）；短期过渡方案可对 10 个核心路由预渲染静态 HTML。

**P0-2 结构化数据与索引基础设施全缺失**
- 证据：全站无 JSON-LD、canonical、Open Graph、Twitter Card、sitemap.xml、robots.txt、favicon。curl 实测 404。
- 建议（可直接落地）：
  1. `robots.txt`：`User-agent: *` / `Allow: /` / `Sitemap: https://tokenocean.net/sitemap.xml`（同时显式放行 GPTBot 等，见 GEO）。
  2. `sitemap.xml`：以 `<url><loc>https://tokenocean.net/</loc><lastmod>2026-12-16</lastmod></url>` 起步，path 路由迁移后逐页补充。
  3. 每路由输出独立 `<link rel="canonical">`（迁移后）。
  4. JSON-LD 最小集：`Organization`（name/logo/url/contactPoint/email + `sameAs` 指向 LinkedIn/Crunchbase/GitHub）+ `WebSite`；产品页用 `Service`/`Product`；Insights 简报用 `Article`（headline/datePublished/author）；核心页加 `BreadcrumbList`。
  5. favicon + apple-touch-icon（缺失影响 SERP 品牌展示与移动端收藏体验）。

### P1

- **P1-1 固定 title/description 关键词覆盖不足**：唯一入口 title "Token Ocean | Global Token Factory Operations" 不含 GPU/inference/AI infrastructure 等目标词；description 有 GPU/inference 但缺品牌+品类组合。route() 动态改 title 的机制本身正确，但因 hash 路由不被独立索引，动态 title 实际无效——迁移后才能生效。
- **P1-2 正文内链全部为 `<a href="#…">`**：链接权重与锚文本信号无法传递到可索引 URL；footer 全站链接同样落在 hash 上。迁移 path 路由后自动修复；现有锚文本（"Explore Token Factory" 等）质量尚可。

### P2

- **P2-1 图片 alt 分配合理**：语义图有描述性 alt（海洋图、"Exploded Token Factory with GPU racks…"），装饰图规范使用空 alt，品牌 SVG 用 aria-hidden。可选优化：atlas 图 alt 加入区域关键词。
- **P2-2 基础信号正确**：`<html lang="en">`、skip link、每路由唯一 h1（hero 用 h1、gallery 用 h2，已实测）、外链 `ext()` 为 `target=_blank rel="noopener noreferrer"`——指向 Stanford HAI/MLCommons 属编辑性引用，无需 nofollow/sponsored，现状合规。
- **P2-3 核心指标预估（结构依据）**：LCP 良好——sea.webp 有 preload + fetchpriority=high，hero 容器固定高 `height:min(66vw,380px)`；CLS 低——atlas(893/410)、blueprint(1.46)、cover(0.82) 均有 aspect-ratio，装饰图绝对定位，系统字体无 FOUT；TBT 低——JS 合计 47KB（gzip 约 12KB）。主要残留风险：LCP 元素本身由 JS 注入，依赖脚本执行。

## 三、GEO 评审（生成式引擎优化）

### P0

**P0-1 在 ChatGPT/Perplexity/AI Overviews/Claude 中几乎无法被引用**
- 证据：GPTBot/ClaudeBot/PerplexityBot 多数不执行 JS 或渲染不完整；本站 CSR-only + hash 路由下，LLM 只能取到 30 行壳 HTML 与两条固定 meta。
- robots.txt 缺失 = 默认允许抓取，方向上利大于弊（AI 爬虫可进），但建议显式声明 `User-agent: *` Allow 并逐个放行 GPTBot/ClaudeBot/PerplexityBot/Google-Extended，杜绝误配。前提仍是 P0-1 的渲染层修复，否则"允许抓"也抓不到内容。

**P0-2 可引用内容与 E-E-A-T 信号不足**
- 通读 content.js 全部 7 篇 insights：5 篇站内简报为"方法论文"（如 What does a GPU cluster actually earn? 设定边界/分离产销/测试利润率三小节），无数据点、无统计、无外部出处标注，是流程建议而非可被引用的事实段落；2 篇（Stanford HAI AI Index 2026、MLPerf Inference Datacenter）仅为外站导航链接。全站无作者署名、无发布日期；无公司地址/电话（仅 BD@tokenocean.net）。
- 建议：每篇简报补发布日期、作者/团队署名、至少 2-3 个带出处的数据点；增加含 NAP 与背景介绍的 Organization 内容块。

### P1

- **品牌实体一致性与外部关联缺失**：无 sameAs、无 LinkedIn/Crunchbase/GitHub 关联，生成引擎建立"Token Ocean = GPU 推理服务商"实体置信度低，存在同名实体混淆风险。

### P2

- **缺 FAQ/定义式内容**：全站约 1500 词（content.js 约 1421 + 静态约 95），GPU/inference 有覆盖，但缺 "What is a token factory?" 之类的定义句/FAQ 供 AI 直接摘引。

## 四、总体结论：有条件上线

工程质量好：SHA256 全过、渲染零错误、可访问性细节到位、CWV 结构基础好（preload/aspect-ratio/系统字体）。但 SEO/GEO 存在结构性缺陷：CSR-only + hash 路由使核心页面在搜索引擎与生成式引擎中双双不可见，等于对两大获客渠道关闸。
**条件**：完成三项 P0（path 路由或预渲染、JSON-LD+canonical+sitemap/robots/favicon、内容署名/日期/实体信息）后方可正式对外推广；P1/P2 可上线后一个月内跟进。直接以当前形态上线并推广 = 不建议。
