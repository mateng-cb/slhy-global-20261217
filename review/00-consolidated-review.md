# Token Ocean 国际门户 v3.1 综合评审报告

- 评审日期：2026-12-17 ｜ 评审对象：`TokenOcean_Portal_v3.1_Deploy/`（目标站 https://tokenocean.net/）
- 评审团：许清楚（需求定位+运营推广）· 高见远（设计与架构）· 寇豆码（开发代码质量）· 严过关（SEO/GEO+本地验证）
- 分报告：`01-product-ops-review.md` ｜ `02-architecture-review.md` ｜ `03-code-review.md` ｜ `04-seo-geo-review.md`

---

## 一、总体结论：有条件上线（四方一致）

**工程底子好，商业基础设施缺位。** 包完整性（SHA256 全过）、渲染质量（桌面/移动零 console 错误）、代码质量、可访问性细节、CWV 性能结构均达标；但站点当前对搜索引擎与生成式引擎「双不可见」、零公司实体信任信息、全部转化依赖 mailto 单点且零追踪、加上 3 个真实代码 Bug——这四类问题不解决就上线推广，等于对两大获客渠道关闸、对企业访客判「不可信」。

**分层上线条件：**
- **T1（任何对外暴露前必须修，合计约 1 天工作量）**：安全响应头、head 静态补齐（OG/favicon/robots/sitemap）、3 个代码 P0、示例商机声明升级。
- **T2（正式推广/发物料前必须修，约 3-5 天）**：公司实体信息、非 mailto 转化通道 + GA4 埋点、路由可见性方案（path 迁移或核心页预渲染）。
- **T3（上线后 30 天内）**：内容 E-E-A-T 补齐、JSON-LD 全量、图片压缩、缓存规则、隐私条款补全。

---

## 二、P0 汇总（去重合并后 10 项，按主题分组）

### A. 信任与内容合规
| # | 问题 | 证据 | 修复方向 | 层级 |
|---|------|------|---------|------|
| A1 | 零公司实体信息：无法律主体/注册地/地址/电话/团队/案例，仅一个匿名邮箱 | content.js L143-170（company 页）、index.html L24-29（页脚） | 页脚+company 页补实体全称/注册地/联系方式/团队简介；同时是 GEO E-E-A-T 的根基 | T2 |
| A2 | 虚构商机墙误导风险：12 条示例带正式编号 TO-3xx、badge、筛选器，海外买方默认「展示即真实」 | content.js L322-419、app.js L154/L101 | 上线前换 2-3 条真实条目，或将示例声明升级为首页+Market 页顶部横幅+EXAMPLE 水印；公示 /post 人工审核 SLA | T1 |

### B. 转化与运营
| # | 问题 | 证据 | 修复方向 | 层级 |
|---|------|------|---------|------|
| B1 | 全部 7 类询盘走 mailto: 单点：企业 Outlook 常拦截、移动端无邮件 App 即失败、零回执零追踪 | app.js L13-23（composeLink）、L237（topics）、README §02 | 并存非 mailto 通道（Formspree 托管表单或 WhatsApp/LinkedIn/Calendly）+ Contact 页静态兜底块；接 GA4+事件埋点（cta_click/mailto_click/copy_click） | T2 |

### C. 可见性（SEO/GEO，根因同源）
| # | 问题 | 证据 | 修复方向 | 层级 |
|---|------|------|---------|------|
| C1 | CSR-only + hash 路由：#/market、#/read/economics 不被 Google 作独立 URL 索引（#! 协议 2015 废弃）；GPTBot/ClaudeBot/PerplexityBot 多数不执行 JS → 生成式引擎零引用；Facebook/LinkedIn 爬虫不执行 JS → 分享卡片无从生成。5 产品页/12 机会/5 简报全部不可见 | index.html 仅 30 行壳、app.js L276-307（hash 分发）、content.js 全部文案 | 短期：对 10 个核心路由预渲染静态 HTML（最快）；中期：迁移 History API path 路由 + nginx `try_files $uri /index.html`（架构师给出三步渐进迁移路径，见分报告 02 §P2-1） | T2 |
| C2 | 索引基础设施全缺失：无 JSON-LD/canonical/OG/Twitter Card/sitemap/robots/favicon（curl 实测 404） | index.html head 区、实测 404 清单 | robots.txt 放行+声明 sitemap；sitemap.xml 逐页 lastmod；JSON-LD 最小集 Organization（含 sameAs→LinkedIn）+WebSite，简报加 Article，核心页加 BreadcrumbList；补 favicon+apple-touch-icon | T1（head 静态部分）/ T3（JSON-LD 全量） |
| C3 | 内容不可引用：5 篇自研简报无数据点/出处/署名/日期（E-E-A-T 缺失），NAP 全缺失，无外部实体关联 | content.js 全部 7 篇 insights 通读结论 | 每篇补日期、署名、2-3 个带出处数据点；Organization 背景块；LinkedIn 主页+页脚链接 | T3 |

### D. 安全
| # | 问题 | 证据 | 修复方向 | 层级 |
|---|------|------|---------|------|
| D1 | nginx 无任何安全响应头；CSP 有硬冲突点（品牌用 `<svg><image href="brand.png">` 引位图） | nginx.conf.example（18 行无 add_header）、index.html:11 | nginx 一套下发：CSP（img-src 'self' data:）+ nosniff + XFO DENY + Referrer-Policy + HSTS（先确认 gateway 子域全站 HTTPS 再下发） | T1 |

### E. 代码缺陷（各 ≤5 行改动）
| # | 问题 | 证据 | 修复方向 | 层级 |
|---|------|------|---------|------|
| E1 | Gallery 键盘导航死循环：方向键回绕在含 inert 面板的按钮集合上弹跳，键盘用户无法离开首屏（WCAG 2.1.2 违例）；硬编码 4 与 prod 数组耦合 | app.js:97 `(i+dir+4)%4` | 以 prod.length 回绕 + 对 inert pane 按钮做 roving tabindex | T1 |
| E2 | wall() 展台轮播越界：listings 非 6 倍数时（13 条即触发）最后一屏渲染空白且空置满 10s，大会大屏故障 | app.js:203 `offset=(offset+6)%len` | 改为 `offset+6>=len` 时归零 | T1 |
| E3 | 移动端面板切换 530ms 魔法延迟强制跳滚，与用户手势竞争 | app.js:87-92 | 延迟降至 ≤300ms 或改 scroll-margin-top；滚动前校验 activeElement | T1 |

---

## 三、P1 要点汇总（上线前后跟进，各分报告含完整细节）

- **架构**：缓存规则缺口（JS/CSS 落 no-cache，补 immutable + ?v= 版本化）；图片 2.6MB 无 lazy/srcset（压缩至 ~1.2MB + loading=lazy）；Dockerfile 加固（HEALTHCHECK/非 root）。
- **产品/运营**：无埋点无法归因（GA4+UTM）；无 LinkedIn 主页（海外 B2B 验真第一入口）；隐私页不满足 GDPR 最低条款（无 cookie 设计反而负担极低，写齐即可）；"Joint research brief" 署名虚标嫌疑；content.js 无变更流程（git+复核+SHA256 更新）。
- **代码**：esc() 未转义单引号（防御性缺口，建议随版修复）；leadTable indexOf 反查索引脆性；toWellFormed/Object.hasOwn 旧浏览器基线（低危）；#global/xyz 静默回落；clipboard 降级路径焦点混乱。
- **SEO**：title/description 关键词覆盖不足（path 路由迁移后才生效）；hash 内链不传权重（迁移后自动修复）。

## 四、明确排除的疑点（防误报，工程师已逐项验证）

mailto body 编码无注入风险；非法 id（#intro/01、#project/abc）均正确回落；品牌克隆仅执行一次无重复注入；innerHTML 全量重渲无事件泄漏；外链 rel 合规无需 nofollow；CWV 结构基础好（preload/aspect-ratio/系统字体，JS 仅 47KB）。

## 五、上线后 30 天路线图建议

1. **第 1 周**：T1+T2 全部完成 → 部署上线 → GA4 验证事件 → Search Console 提交 sitemap。
2. **第 2-3 周**：JSON-LD 全量、简报补数据点/署名/日期、图片压缩、缓存规则、LinkedIn 主页建立。
3. **第 4 周**：评估真实供需条目替换示例墙；确定 path 路由迁移排期（若 T2 采用了预渲染过渡方案）；内容更新流程落地。

## 六、架构定性（不做整改的部分）

hash 路由、无框架、零构建、位置数组 schema——在当前体量下是**合理简化而非缺陷**，不构成上线阻塞；架构师给出了真实数据接入/多语言/CMS 的最小演进路径（分报告 02 §四），核心原则：**绝不把真实公司联系人/底价写进静态文件**。
