# Strapi Schema 定稿（v1.0）

> 工单：Strapi 字段级 schema 定稿（2026-09 确认）。整合 ADR-0002（Page 集合 + Dynamic Zone + 导航派生）、ADR-0007（i18n 预留）、ADR-0008（8 区块 + 2 全局件 + 5 元素 + 皮肤）、区块分类法工单结论、两份区块盘点报告的元素字段并集。

## 0. 设计总则

1. **皮肤不入库**：区块组件不设 skin 字段——皮肤由 `Page.site`（main/hq）派生，整页统一渲染为对应风格。区块级底色差异走 `theme` 变体轴。（已确认）
2. **序号不入库**：steps 中文数字、卡片序号等由前端按皮肤/布局渲染，CMS 只存有序条目。
3. **URL 外置**：slug 命名、子站路径前缀归「URL 规划与 301 映射表」工单定稿；本 schema 的 slug 为单级，子站归组靠 `site` 字段。
4. **表单 URL 全局化**：区块按钮默认引用 site-config 的全局表单链接，仅个别按钮可覆写。

## 1. Page 集合（`api::page.page`）

| 字段 | 类型 | 说明 |
|---|---|---|
| title | string | 后台识别名 |
| slug | uid | URL 路径段 |
| site | enum `main` / `hq` | 主站 / 子站；派生整页皮肤（已确认：页面级派生，区块无 skin 字段） |
| sections | dynamic zone（8 区块） | 页面内容序列，运营可增减排序 |
| seo | component `shared.seo` | title / description / ogImage / noindex |
| navTitle | string（可空） | 派生导航的显示名，空则用 title（已确认：自关联方案） |
| navOrder | integer | 导航排序 |
| navHidden | boolean | 在导航中隐藏（如白皮书落地页） |
| navParent | relation → Page（自关联，可空） | 二级下拉：指向父级页面，删父页自动降级 |
| ctaLabel / ctaUrl | string（可空） | 逐页导航 CTA（ADR-0002） |
| disclaimer | richtext（可空） | 页面级免责声明（子站页脚法定口径） |

发布走 Strapi 内置 draft/publish（`publishedAt`）；preview 走按需再生链路工单定稿的方案（`status=draft` + 只读 token）。

## 2. 八个区块组件（category `sections`）

公共字段：`head`（elem.section-head，0-1）。

| 组件 | 字段（除 head 外） | 变体枚举 |
|---|---|---|
| `sections.hero` | eyebrow、heading（inline richtext，支持 em/br）、lead、detail（0-1）、metaRows（repeatable {label, text}，0-1，白皮书 hero-meta 用）、actions（elem.action ×0-2）、badges（string[]）、rightPanel（elem.media-panel，0-1） | rightPanel.kind 即变体：imageCard / govCard / showcase / screen / cover / none |
| `sections.card-grid` | cards（elem.card，repeatable）、columns | theme: default/tint/navy；layout: grid/row；columns: auto/3/4 |
| `sections.process-flow` | steps（elem.card，repeatable，footnote 承载「交付」脚注） | orientation: horizontal/vertical |
| `sections.split-media` | lead、checks（elem.list，0-1）、actions（×0-2）、rightPanel（elem.media-panel） | theme: default/tint/dark；rightPanel.kind: showcase/govCard/screen/compliance/panel |
| `sections.content-grid` | kind=news 时：newsLimit（int，自动拉取最新 N 条，不配 cards）；其余 kind：cards（elem.card）、featured（bool）、linkCards（bool） | kind: insight/publication/news（已确认：分类绑定） |
| `sections.signal-band` | items（repeatable {label, text}） | 无（3-5 格自适应） |
| `sections.cta-band` | eyebrow、heading、text、buttons（elem.action ×1-2）、tip（0-1）、formUrlOverride（string，0-1） | 默认引全局表单链接 |
| `sections.stat-strip` | stats（repeatable {value, label}） | 无 |

子站映射（区块分类法工单）：service-hero/page-banner→hero；benefit-grid/service-catalog/partner-types→card-grid；steps→process-flow；two-col→split-media；value-strip→signal-band；overview-image→split-media 无左栏或 hero rightPanel=showcase。

## 3. 五个元素组件（category `elements`）

| 组件 | 字段 |
|---|---|
| `elements.card` | label（短文本，可空——序号/图标字/区域名通用）、icon（media，可空）、tag（分类标签，可空）、heading、body（text）、list（elem.list，可空）、link（可空）、ctaText（可空）、footnote（可空，交付行/结论行/结果行） |
| `elements.section-head` | eyebrow（可空）、heading、lead（可空）、align: center/left |
| `elements.action` | label、type: primary/secondary/outline、url（内/外链/锚点统一存 URL） |
| `elements.media-panel` | kind: image/imageCard/showcase/screen/cover/panel/compliance、image（media，可空）、title、caption、kvRows（repeatable {key, value}，panel 用）、miniItems（repeatable {label, text}，screen 用）、checks（elem.list，compliance 用） |
| `elements.list` | style: diamond/numbered/check、items（repeatable {term（可空粗体词条）, text}） |

## 4. News 集合（`api::news.news`）

| 字段 | 类型 | 说明 |
|---|---|---|
| title / slug | string / uid | 列表卡与详情页 |
| cover | media | |
| excerpt | text | 列表卡摘要 |
| body | richtext | 详情页正文 |
| category | enum: report/event/coverage | 报道/活动/简报 |
| externalUrl | string（可空） | **二态**（已确认）：有值→列表卡直跳外链；无值→进 /news/[slug] 详情页 |
| publishedAt | datetime | 列表排序 |

## 5. 专题落地页集合（`api::landing-page.landing-page`）

**纯区块拼装**（已确认）：不设 hero 专用字段组——kicker/sub/desc 用 hero 区块的 eyebrow/lead/detail，CSS 封面用 rightPanel（media-panel kind=cover），meta 用 hero.metaRows，数字指标用 stat-strip 区块。

| 字段 | 说明 |
|---|---|
| title / slug | |
| site | enum（默认 main，预留政务风 landing） |
| sections | dynamic zone（复用同 8 区块） |
| navSimple | boolean：极简导航变体（v1 现状：brand + 锚点 + 获取按钮） |
| seo | 同 Page |

## 6. 全局配置（single type × 2，已确认拆分）

**`site-config-main`**：brand（logo、名称、定位文案）、navCta（默认按钮文案）、footer（联系邮箱[]、链接组 repeatable {title, links[]}、公司名、ICP 备案号、免责默认文案）、formUrl（全局表单链接）。

**`site-config-hq`**：officialBar（站名标语、返回主站链接）、brand（logo、站名、公司全称）、footer（链接组、免责默认文案）、formUrl。

## 7. i18n 与命名

- 全部 collection 开启 locale 能力，首期仅 `zh-Hans`（ADR-0007）。
- 组件 category 命名：`shared`（seo）、`sections`、`elements`——与既有 slhy-cms 的 `home.*`/`cn.*` 体系无关（ADR-0001 独立项目）。

## 8. 定稿决策记录（2026-09 grilling 确认）

| # | 决策点 | 结论 |
|---|---|---|
| 1 | 皮肤机制 | 页面级派生（Page.site），区块无 skin 字段 |
| 2 | 导航字段集 | navTitle/navOrder/navHidden + navParent 自关联二级下拉 |
| 3 | contentGrid news 来源 | 分类绑定：kind=news 自动拉最新 N 条（newsLimit），其余手动卡片 |
| 4 | News 二态 | externalUrl 有值直跳外链，无值进站内详情页 |
| 5 | landing-page 结构 | **纯区块拼装**，无 hero 专用字段组；hero 补 metaRows，stats 走 stat-strip |
| 6 | site-config | 拆 main / hq 两个 single type |
