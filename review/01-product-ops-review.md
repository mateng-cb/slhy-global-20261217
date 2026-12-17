# Token Ocean 国际门户 v3.1 · 需求定位与运营推广维度评审报告

评审人：许清楚（产品经理）｜日期：2026-12-16｜对象：`public/`（index.html / app.js / content.js / style.css）+ README_zh-CN.txt

---

## P0 上线阻塞（3 条）

**P0-1 站点零公司实体与信任信息，海外 B2B 无法成单**
- 问题描述：全站没有任何法律主体名称、注册地、办公室地址、电话、团队成员、客户案例或行业背书，仅一个匿名邮箱支撑全部转化。
- 证据：`content.js` L143-170「company」页（四段纯方法论，无实体/团队/案例）；`index.html` L24-29 页脚（仅 slogan + 邮箱 + ©2026）；`app.js` L232-236 company 渲染同样无实体信息；README L32「没有真实客户、价格或资源库存」。
- 建议：上线前在页脚与 /#company 页补充法律实体全称、注册地/办公地、联系方式（电话或在线会议预约）、团队/顾问简介；如实体未定，至少给出可验证的注册号或托管主体，否则企业买方在供应商尽调环节直接流失。

**P0-2 全站转化依赖 mailto:，企业环境高失败率且零追踪**
- 问题描述：七个询盘入口（contact/capacity/site/inquiry/pilot/partnership/post/intro）全部经 `composeLink` 生成 mailto:，无服务端表单、无提交回执、无任何埋点；桌面 Outlook/企业安全策略常拦截 mailto，移动端无邮件 App 配置时直接失败且无兜底反馈；访客发出后是否送达、转化率如何，运营方完全盲。
- 证据：`app.js` L13-23（composeLink 纯 mailto）、L237 topics 全部入口、`index.html` L25 页脚 mailto；README L27「没有 SMTP 密码、服务端发信、CRM」。
- 建议：上线时必须并存一条不依赖本地邮件客户端的通道：托管表单服务（Formspree/云函数）或至少在 Contact 页固定展示 WhatsApp/LinkedIn/Calendly 等替代联系方式；同时注入 GA4 + 事件埋点（cta_click/mailto_click/copy_click），否则上线后无法评估任何推广渠道。

**P0-3 Market Connect 12 条供需信息为虚构示例，存在被误认真实商机的合规与商誉风险**
- 问题描述：12 条 listings 全为匿名示例，虽然页面有 "Illustrative examples only" 声明，但引用编号（TO-3xx）、供需 badge、地区筛选构成完整的假商机墙；海外企业用户按 B2B 惯例默认展示即真实，若大会扫码观众将其当真实供需洽谈，将产生误导性陈述风险，也直接违反 README「不将示例当作已签约项目」的边界。
- 证据：`content.js` L322-419（12 条匿名 listings）；`app.js` L154 ref='TO-300+i*7'（正式感编号）、L160 notice、L101 首页即展示 3 条 mini lead；README L32。
- 建议：要么上线前替换为真实审核后的供需条目（哪怕仅 2-3 条），要么把示例声明升级为不可忽略的横幅（首页+Market 页顶部）并将示例条目视觉上明显弱化（如"EXAMPLE"水印）；同时明确供需申请的人工审核 SLA（谁审、多久回复、拒绝标准）并在 /#post 页公示。

---

## P1 上线前应解决（5 条）

**P1-1 无分析埋点与 UTM 承载能力，推广投放无法归因**
- 证据：index.html `<head>`（L2-7）无任何 script 埋点；app.js 无 gtag/事件上报。
- 建议：接入 GA4（或 Plausible）并在 site/top/market/wall 五处 CTA 与 mailto/copy 动作上加事件；大会物料链接统一带 UTM。

**P1-2 社交与品牌露出缺失：无 favicon、无 OG/Twitter 卡、无社媒账号**
- 证据：index.html L2-7 head 区无 favicon link、无 og:/twitter: 标签；Glob 确认无 favicon.ico/robots.txt/sitemap.xml；style.css 亦无相关配置。
- 建议：补 favicon + OG 图（分享到 LinkedIn/WhatsApp 的门面，B2B 决策人高频场景）；建立 LinkedIn 公司主页并在页脚挂链接——海外 B2B 验真第一动作就是查 LinkedIn。

**P1-3 隐私页（Data use）不满足 GDPR/CCPA 最低要求**
- 证据：app.js L272-274 privacy()：仅说明示例数据与浏览器端草稿机制，无数据控制者身份、处理目的/法律基础、数据主体权利（访问/删除）、保留期限、监管机构申诉渠道；页脚仅 "Data use" 一链，无 Terms。
- 建议：补充控制者实体、联系邮箱、目的与法律基础（legitimate interest）、数据主体权利与行使方式；好消息是站点无 cookie、无追踪、表单不出浏览器，GDPR/CCPA 合规负担天然极低，只需把上述条款写齐。

**P1-4 Insights Lab 外链内容版权与编辑归属风险**
- 证据：content.js L295-320：两条外链（Stanford HAI AI Index 2026、MLCommons MLPerf）标注 "Original source"，library 页（app.js L219）已注明 "Hosting a full report requires permission"——链接本身风险低，但若未来做摘要/转载/引用图表，需遵守原站 license（HAI CC BY-ND 禁改、MLCommons 商标规范）；此外 4 篇自研简报落款 "Token Ocean · White paper brief / Joint research brief"，"Joint" 暗示合作方但站内无任何合作方署名，存在虚标合作嫌疑。
- 建议：保留链接+原文直达模式；自研简报统一改为 "Token Ocean Insights Lab" 署名；如确有联合研究，补合作方名称。

**P1-5 内容更新机制无流程保障，运营可持续性弱**
- 证据：无 CMS，全部文案在 content.js（420 行），README 仅一句「更新时同步改 content.js」且无版本/审核流程；README L33 提到大会二维码已指向正式域名，部署到测试域名扫码仍会到正式站——意味着上线后 content.js 任何误改立即全网可见且扫码扩散。
- 建议：建立最小内容流程：content.js 变更 = git 提交 + 二人复核 + SHA256SUMS 更新；给 Insights 简报定更新节奏（如月更）；/post 供需审核写明责任人。

---

## P2 后续优化（5 条）

- P2-1 纯静态+hash 路由对 SEO/GEO 不利，单页 title/description 固定，后续应考虑预渲染各路由或 SSR/SSG 迁移（SEO 维度详评归严过关）。
- P2-2 补 LinkedIn 主页运营与案例（哪怕是设计合作案例）逐步替代匿名示例墙。
- P2-3 增加多语言或至少区域落地页，当前纯英文站对东南亚/中东运营商标群触达不足。
- P2-4 newsroom/press kit（新闻室、品牌资源下载）缺失，后续媒体合作无法自助取材。
- P2-5 Brand 页脚 `© 2026 Token Ocean` 缺法律主体后缀（如 "Token Ocean Pte. Ltd."），实体确定后补齐。

---

## 总体结论：有条件上线

理由：产品定位（GPU 算力→推理服务商业化撮合）清晰、四产品线信息架构完整、CTA 路径顺畅、无 cookie 无服务端处理的隐私设计反而降低合规负担，作为「占位 + 邮件人工撮合」的早期门户功能闭环成立。但三条 P0 直接命中 B2B 生死线：零实体信任信息、mailto 唯一转化通道且零追踪、虚构商机墙误认风险——在海外企业买方眼里，这三点任何一条都足以让访客判定「不可信」并流失。**建议满足 P0-1（补实体信息）、P0-2（增非 mailto 通道+埋点）、P0-3（示例声明升级/换真实数据）后上线；P1 五项力争上线两周内补齐。**
