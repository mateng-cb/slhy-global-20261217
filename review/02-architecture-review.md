# Token Ocean 国际门户 v3.1 —— 设计与架构维度评审报告

评审人：高见远（Gao）· 架构师 ｜ 评审对象：`TokenOcean_Portal_v3.1_Deploy/public` + Dockerfile + nginx.conf.example ｜ 结论先行：**有条件上线**

---

## 一、P0 —— 上线阻塞项

### P0-1 缺少安全响应头（CSP、XFO、XCTO、HSTS）且 CSP 配置存在硬冲突
- **证据**：`nginx.conf.example` 仅 18 行，无任何 `add_header` 安全头；`index.html:4` 已有 `<meta name="referrer" content="no-referrer">`，但 HTTP 层无 `Referrer-Policy`；`Dockerfile` 基于 `nginx:stable-alpine` 无 TLS 终结。
- **关键冲突**：`app.js` 为品牌在 `<svg><image href="brand.png">` 两处引用位图（`index.html:11`），若按标准建议直接下发 `img-src 'self'`，当前 `SVG <image>` 外链位图在部分浏览器/爬虫渲染管线中可能被拦（SVG 文档对外部资源有独立加载规则）。
- **建议**：nginx 头一套下发齐：`Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`（`img-src` 显式含 `data:`，规避 `<image href>` 位图引用被误拦）；`X-Content-Type-Options: nosniff`；`X-Frame-Options: DENY`；`Referrer-Policy: no-referrer`；`Strict-Transport-Security: max-age=31536000; includeSubDomains`（注意 HSTS 覆盖 `gateway.` 子域，需先确认网关全站 HTTPS 再下发）。
- **附加风险**：本站无 favicon；hash 深链被外部工具抓取时可能落入默认图标或 404，建议补一枚。

### P0-2 路由与内容全在 JS 内，SEO 主体内容对搜索引擎不可见
- **证据**：`app.js:276-307` 的 `route()` 以 `hash` 分发，`main` 初始为空（`index.html:23`）；全部文案在 `content.js`（420 行 JSON）；`index.html` 仅 30 行壳文档。
- **后果**：Google 能执行 JS 可勉强收录；Bing/百度/Yandex 及部分企业爬虫对 hash 路由与 CSR 内容收录极差；社交爬虫（Facebook/LinkedIn/Slack）**不执行 JS**，OG 卡片（标题/描述/图）无从生成。
- **建议**：上线前至少补齐 head 静态化：`og:title/og:description/og:image/og:url` + `twitter:card`（静态主页卡片即可，深链卡片可后续由预渲染/边缘 Worker 生成）；中期方案见演进路线。

---

## 二、P1 —— 上线前应解决

### P1-1 缓存策略矛盾：文件级缓存头缺 JS/CSS 规则，且与 `?v=` 版本化冲突
- **证据**：`nginx.conf.example:14` 仅匹配 `png|svg|webp`；`style.css` 中 `url(art/loop.webp)`、`url(art/darkmap.webp)` 作为 CSS 背景引用——CSS **不带版本参数**引用这些图片，`max-age=3600` 尚可接受，但 JS/CSS 自身落入 `location /` 的 `no-cache`，每次路由切换/刷新都回源验证。
- **建议**：补一条 `location ~* \.(js|css)$ { add_header Cache-Control "public, max-age=31536000, immutable"; }`，配合已有 `?v=3.1.0` 查询串版本化——每次发版改查询串即可；图片在文件名不变的前提下保持 `max-age=3600` 或提升至 86400。HTML 保持 `no-cache` 正确。
- **CDN 提醒**：nginx `add_header` 在反代/CDN 前置时会被透传，确认 CDN 未覆写为统一策略。

### P1-2 图片体积失控，LCP 与移动流量成本高
- **证据**：`art/` 8 张 webp 合计约 2.6MB（loop 597KB、waves 438KB、stack 375KB、ring 339KB、mesh 267KB、darkmap 277KB、atlas 215KB、sea 167KB）；`index.html:7` 仅 preload `sea.webp`；全站 `app.js` 生成 `<img>` 均无 `loading="lazy"`、无 `srcset/sizes`；首页 `hero()` 引 sea、`gallery()` 一次挂 waves+stack+ring+mesh 四屏图。
- **建议**：webp 压缩目标：hero 类 `≤1600px/≤150KB`、装饰图 `≤1200px/≤100KB`（`cwebp -q 72-78`，总体可压到 ~1.2MB）；非首屏图统一补 `loading="lazy" decoding="async"`（改动集中在 `app.js` 的 `gallery()/product()/atlas()` 模板）；输出 1600/960/480 三档 + `srcset`；未用资源（若 loop/darkmap 仅作 CSS 背景）确认无冗余 preload。

### P1-3 mailto 表单为转化漏斗单点，无降级路径
- **证据**：`app.js:13-23` `composeLink()` 以 mailto 承载全部转化；`index.html:25`、`README` §02 均指向 `BD@tokenocean.net`；`app.js:21` 已自适配 >1800 字符时仅保留 subject 的截断保护，说明团队知晓 mailto 局限。
- **建议**：上线前在 Contact/Post a listing 页补静态兜底块：直接展示邮箱 + "copy email"（复制按钮已有 `copyToClipboard`，补一个静态入口即可）+ 建议字段清单，明确告知"邮件客户端未装/ webmail 用户请直接发信至 BD@tokenocean.net"。中期接 Formspree/basement 类静态表单服务或轻量 serverless 端点。

---

## 三、P2 —— 后续优化

### P2-1 hash 路由长期定位：接受现状，规划渐进迁移
- **证据**：`route()` 按 hash 一层分发（`#/global/eu`、`#/project/3`、`#/partnership/research`）；`README` 明确"无需服务端重写"。
- **判断**：对无 SEO 团队、无内容运营排期的 B2B 门户型站点，hash 路由**可接受**，不建议上线期强改 history（需服务端 rewrite + 全链路回归）。中期若做 SEO/GEO，迁移路径：1) 保留 hash 逻辑，路由表抽出 `routes` 映射；2) nginx 对一批白名单路径 `/products/*`、`/insights/*` 做 `try_files … /index.html` fallback（hash 版本天然不受影响）；3) 逐页替换 `location.hash=` 写入为 `history.pushState` + 同一 `route()`。
- **语义性问题**：`#/project/0` 类数字 ID、`#/read/economics` 混用 ID/slug，中期统一为 slug。

### P2-2 渲染策略：全量 innerHTML 重建 + 事件重绑
- **证据**：`app.js:101` 等每页 `main.innerHTML=…`；`bindGallery()/bindFilter()` 每次 route 全量 `onclick=` 重绑；`wall()` 的 `setInterval` 依赖 route 手动 `clearInterval`（`app.js:280,206`）。
- **建议**：不改框架的前提下收敛为两步：1) 事件委托——`main` 上挂一个 listener，按 `data-*` 分发，路由切换天然零残留；2) `route()` 末尾统一 cleanup（interval/timer 集中在 route 内 clear 已做，补 `scrolled` 类即可）。中期引入 lit-html 类轻量库（<5KB）管理模板，避免手写字符串拼接 XSS 面扩大（当前 `esc()` 覆盖尚可）。

### P2-3 内容/渲染耦合：无框架渲染依赖结构化数据 schema 稳定
- **证据**：content.js 用**位置数组**（`pages.factory = [name, tagline, desc, i, parts, action, url, action2, url2]`），渲染按索引取值（`app.js:122` `let [name,title,d,,parts,...]=pages[k]`）。
- **建议**：内容增长/多语言前，把位置数组重构为具名对象 `{name, tagline, description, sections, ctas}`；schema 用 JSON Schema 校验；为多语言预留 `content/en.js`、`content/zh.js` 结构。渲染层不动，仅数据契约升级。

### P2-4 Dockerfile 加固
- **证据**：`Dockerfile` 5 行：无 HEALTHCHECK、非 root、无只读根文件系统提示；`EXPOSE 8080`；无镜像标签 digest 固定。
- **建议**：`RUN chown -R nginx:nginx /usr/share/nginx/html && chmod -R a-w`；`USER nginx`（需同步处理 /var/cache/nginx 与 /run 写权限或挂 tmpfs）；`HEALTHCHECK CMD wget -qO- http://127.0.0.1:8080/ || exit 1`；EXPOSE 注释明确"由前置 HTTPS 层转发"。

### P2-5 性能与体验小项
- **证据**：JS/CSS 合计约 83KB 未压缩、无 minify、无 brotli/gzip 预压缩文件。
- **建议**：`esbuild app.js --minify` + CSS minify（本地脚本，不引入构建链）；nginx 开 `gzip on` 或预生成 `.br/.gz` + `gzip_static on`；83KB → 约 25KB，首字节后解析成本显著下降。`index.html` 补 favicon。

---

## 四、演进路线（真实数据 / 多语言 / 内容管理）

1. **真实供需数据**：content.js 已收口为唯一数据源（好基础）。最小改造 = 把 `listings` 从打包常量改为构建期/发布期拉取的 JSON 文件（`data/listings.json` + `fetch` + 骨架屏），nginx 对 `/data/*` 设短缓存；**绝不要**把真实公司联系人/底价写进静态文件（README §03 已警示，评审同判）。
2. **多语言**：i18n 前置条件是 P2-3 的 schema 具名化。路径：`content/{en,zh}.js` + `?lang=` / hash 段 / navigator.language 首选探测；URL 上用 `#/en/factory` 或子路径 `/zh/`，子路径需 nginx rewrite。
3. **内容管理**：接 Headless CMS（Strapi/ Sanity/Payload）→ 发布流水线生成静态 JSON → CDN。**不必引入 React/Vue**——渲染层模板字符串已够用，瓶颈在数据契约而非 UI 框架。

---

## 五、总体结论

**有条件上线。**

理由：
1. P0-1（安全头）与 P0-2（OG 静态卡片 + favicon）均为**小时级**改动，只动 `nginx.conf.example` 与 `index.html`，不动业务逻辑，上线前必须补齐；
2. P1 三项（缓存规则、图片压缩 + lazy、mailto 兜底）影响首屏性能与转化漏斗，建议上线前一并处理，均不涉及架构变更；
3. hash 路由、无框架渲染、位置数组 schema、Dockerfile 简陋——这些是**当前体量下的合理简化**，不是缺陷；按演进路线渐进升级即可，不构成上线阻塞。

架构底子干净：单一数据源、无依赖、零构建、部署面积极小，符合"静态门户先行、复杂度后置"的正确策略。
