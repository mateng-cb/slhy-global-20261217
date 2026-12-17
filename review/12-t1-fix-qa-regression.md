# TokenOcean Portal v3.1 — T1 六项修复 QA 回归验证报告

- 报告编号：`review/12-t1-fix-qa-regression.md` ｜ 日期：2026-12-17
- 验证人：严过关（QA 工程师，独立新鲜视角，不预设修复正确）
- 基线 commit：`96793c5`（修复前原始包）｜ 验证对象：工程师 T1 修复（工作区 + commit `de149d1`/`4be7c81` 后的 `public/`）
- 测试轮次：2 轮（第 1 轮 42/50，其中 7 项失败为测试脚本自身缺陷，路由 QA 自修；第 2 轮 22/22 全过）
- 测试环境：本机 Playwright Chromium（真实浏览器）、nginx（homebrew，`nginx -t` 实测）、本地 `python3 -m http.server`（8901 主站 / 8902 注入副本，测毕已停）

---

## 一、逐项验证结果总表

| 项 | 结论 | 证据（一句话） |
|---|:---:|---|
| **E1** Gallery 键盘导航 | **PASS** | `(i+dir+buttons.length)%buttons.length` 回绕实测 0→1→2→3→0 双向循环、焦点跟随；roving tabindex 实测初始仅按钮 0 为 `tabindex=0`，切换后跟随；方向键切换同步移除目标面板 `inert`；40 步全页 Tab 遍历无死循环、inert 面板按钮零命中（WCAG 2.1.2 满足，Tab 可离开画廊）；硬编码 `4` 已移除（`app.js:107`） |
| **E2** wall() 轮播越界 | **PASS** | `app.js:213` `offset=offset+6>=listings.length?0:offset+6`；13 条注入副本实测翻页序列 6→6→1→6→6→1→6 循环，无空白屏、第 13 条正常渲染、console 零错误；当前 12 条数据行为与修复前一致（首屏 6 行、Next×2 offset=12 时仍满 6 行） |
| **E3** 移动端跳滚 | **PASS** | 延迟 530ms→280ms（`app.js:98`，reduced-motion 特判已随旧三元删除）；滚动前校验 `document.activeElement`（`app.js:95`）；真实 280ms 定时器实测：焦点移走→`scrollIntoView` 0 次调用；焦点留在目标面板内→正常滚动 1 次；面板状态切换（`app.js:89-90`）先于定时器注册（`app.js:91`） |
| **C2** head 静态基建 | **PASS** | curl 7 项全 200（`/`、`/favicon.ico`、`/apple-touch-icon.png`、`/robots.txt`、`/sitemap.xml`、`/art/og-cover.png`、`/brand.png`）；canonical/og 全套/twitter card 均绝对 URL `https://tokenocean.net/`；sitemap.xml minidom 解析 well-formed 且仅列根 URL（lastmod 2026-12-17）；robots.txt 声明 `Sitemap:`；og:image 1200×630 与 PNG 实际尺寸一致 + alt 声明；`grep ld+json` = 0（未越界 T3） |
| **D1** nginx 安全头 | **PASS*（验证基于工程师删除前的内容捕获，详见风险 R1）** | 重构配置 `nginx -t` 实测 syntax ok；server 块+2 个 location 均有 nosniff/XFO DENY/Referrer-Policy/CSP 四件套；CSP 八指令逐项核对与实际资源一致（全站 `<img src>` 均相对路径、无外部图片引用、无 data: URI 实际使用但保留兼容品牌 `<svg><image href="brand.png">`、无 fetch/XHR 故 `connect-src 'self'` 无风险、无 object/embed/iframe/base 标签）；内联 style 确认存在（`app.js:69/73` atlas pins + hero beacons 定位），`'unsafe-inline'` 偏离成立；HSTS 未下发且有 3 行注释说明条件；`add_header` 按 location 重复三份符合 nginx 继承规则 |
| **A2** 示例声明 | **PASS（带缺陷 P1-Q1）** | 四处横幅 DOM 实测齐全：首页（bannerA）/Market（bannerB 含 "All submissions are manually reviewed before publication"）/post（bannerA）/wall（内联横幅），文案均含 "illustrative examples, not live listings"；EXAMPLE 徽标三处齐：Market/表头行 `.tr.example-card` 12/12、首页 `.mini.example-card` 3/3、`#project` 侧栏 `.example-stamp`；新增色值仅 4 个十六进制字面量（`#526983/#a4c9ef/#d9ebfbcc/#d9ebfbd9`）且有基线先例（基线 style.css 已有 67 处裸 hex，focus outline `#00a1e9` 同类），主文字/背景/边框均走 CSS 变量；**移动端水印实测与 TO–xxx 参考列文字几何冲突 7.8~11.4px，见 P1-Q1** |

**测试脚本自身缺陷（Round 1 → QA 自修，源码无责）**：① 行数统计混入表头行 `.tr.cols`（数据行应为 `.tr:not(.cols)`）；② E1 Tab 预期错误——panel heading buttons 是 roving-tabindex 单选组模式，Tab 从标题落到激活面板 CTA 是正确行为，真正的验收点是 inert 面板不可达 + 全页遍历无死循环；③ E3 对照组时序竞争（focus() 自动滚动先让面板可见）→ 改为 preventScroll+scrollIntoView 打点确定性验证；④ rowClipped 探针未扣除 skew 端角。

---

## 二、回归检查结果

| # | 检查 | 结论 | 证据 |
|---|------|:---:|---|
| 1 | `node --check` | PASS | app.js、content.js 语法均 OK |
| 2 | SHA256 校验 | **PASS（以捕获清单核对）** | 提交 `4be7c81` 删除了 SHA256SUMS.txt 本身；QA 在删除前捕获了该清单（含 4 个新文件条目），删除后逐项核对：public/ 下全部 19 个文件哈希与捕获清单**逐一相符**，零漂移。仓库内已无清单文件可跑 `shasum -c` |
| 3 | 页面功能回归（Playwright 真实浏览器，1280px + 390px，console 零错误实测） | PASS | 15 条核心路由（home/market/global/global-eu/factory/models/insights/library/read-economics/partners/company/contact/privacy/wall/project-2）全部渲染非空且 h1 正确；Gallery 方向键/roving tabindex/Enter 路由正常；wall 1920 大屏首屏 6 行、Next 翻页正常；外链 `target=_blank` 全部带 `noopener noreferrer`（bad=0）；桌面与移动 console/pageerror 均零错误 |
| 4 | `git diff 96793c5` 改动范围 | PASS*（超范围部分经主理人派单扩列许可） | T1 相关改动仅 `public/`（app.js/index.html/style.css + 5 个新静态资源）；未触碰 review/、docs/、templatestrapicli/ 内容。删除 Dockerfile/nginx.conf.example/SHA256SUMS.txt/README_zh-CN.txt、vendored templatestrapicli 属工程拆分范围（commit `4be7c81`），不属本六项修复验收口径 |

## 三、路由判定

**Round 1**：`route: QA`（7 项失败均为测试脚本自身缺陷：计数口径/交互模式预期/时序竞争/探针伪影；源码对应断言经复核全部为正确行为）
**Round 2**：`route: NoOne` — 六项修复在源码层面全部成立，22/22 通过；1 个移动端展示缺陷（P1-Q1，不阻塞）+ 1 个包级缺口（R1，D1 载体未随包交付）移交主理人定夺。

## 四、遗留风险与移交项

| # | 级别 | 描述 | 建议 |
|---|------|------|------|
| R1 | **高（交付缺口）** | **D1 修复从未进入 git 历史**：`git log -S"add_header" -- nginx.conf.example` 证明加头版本只存在于工作区，且 commit `4be7c81`（"Remove nginx.conf.example … deployment files not shipped"）把基线文件一并删除——D1 的 nginx 安全头随载体文件消失。同时 SHA256SUMS.txt、Dockerfile 也被删，包完整性校验链断裂；新栈 `templatestrapicli/deploy/nginx/templates/example.conf.template` 经查 0 条 add_header，安全头未在任何落点存在。主理人派单时工程师申报「正在并行扩清单加入 4 个新文件」，最终却整文件删除，疑似方案中途变更未经确认 | 主理人裁决 D1 的最终落点（恢复 nginx.conf.example / 落到新栈 template / 改由平台层下发），QA 已捕获完整修复内容（本报告附录 A）可即时恢复 |
| P1-Q1 | 低（展示缺陷，不阻塞） | 移动端（≤760px）`.example-card:before` 水印 `bottom:6px;right:0` 与 `.tr` 第五列（Reference，`TO–xxx`）实测重叠：y 7.8~11.4px × x 78px（Market/wall/project 相关表均复现）；桌面端轻微擦边 1.4px。工程师「翻到行底部」的说法属实但未避开该列文字。徽标为 60% 透明度蓝底水印、文字仍可辨读，故不构成可读性阻塞 | 最小修复：媒体查询中给 `.tr` 增加 `padding-bottom:22px`，或将水印改到 `bottom:-2px` 行边框带上（QA 不修源码，交工程师决策） |
| R2 | 信息 | 工程师 14:02 提交 `4be7c81` 后工作区干净；QA 全部动态验证在提交前的内容上进行，且提交后 public/ 19 文件哈希逐一核对无漂移，结论对 HEAD（`4be7c81`）有效 | 无需行动 |
| R3 | 信息 | favicon.ico 含 3 个非正方形成员（16×6/32×13/48×19），多数浏览器可显示但显示为宽条而非方标；属基线资产、非本次修复引入 | 列入 T3 图片整改 |

## 附录 A：D1 修复内容（QA 于删除前捕获，可直接恢复）

nginx.conf.example（已被 `4be7c81` 删除，内容如下，QA 以此通过 `nginx -t`）：
- server 块与 `location /`、`location ~* \.(png|svg|webp)$` 三处均含：
  `add_header X-Content-Type-Options nosniff always;`
  `add_header X-Frame-Options DENY always;`
  `add_header Referrer-Policy strict-origin-when-cross-origin always;`
  `add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'" always;`
- 注释块说明 HSTS 暂缓条件与 add_header 继承规则；`location /` 另有 `Cache-Control "no-cache"`，图片 location 有 `Cache-Control "public, max-age=3600"`

## 附录 B：测试手段与局限

- 动态验证：Playwright Chromium 真实浏览器（1280/1920/390 三种视口），hash 路由、键盘事件、滚动与几何断言均为实测，非静态推断；console/pageerror 全程监听
- E2 越界：独立副本 `/tmp/e2test13`（已清理）注入第 13 条 listing，源文件零改动
- 图像内容：本会话无法直接目检图片，改用像素级解码验证（PNG zlib 解压+滤波还原，采样亮度/通道均值）——og-cover.png 为深蓝底品牌封面（底 #041b3d 系，含亮色图形元素），apple-touch-icon 内容方差 72.8（非空白），favicon 三成员均有实际像素内容
- 未能覆盖：真实 iOS Safari/Android Chrome 真机行为、LinkedIn/Facebook 分享卡片实际抓取（需线上域名）、nginx 完整运行时响应头实测（仅做了 `nginx -t` 语法验证，头下发正确性靠逐字比对三处 location）
