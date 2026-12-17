'use strict';

/**
 * 后台编辑表单字段说明文案表（运营可读小字）。
 *
 * 机制（admin-field-help 工单调研结论）：编辑表单字段下方的说明小字来自
 * content-manager 持久化 configuration 的 metadatas.<field>.edit.description
 * （core_store），仅写 schema.json 的 attributes.<field>.description 不会显示。
 * 故文案集中在本表，由 sync-field-descriptions.js 在每次启动时幂等注入。
 *
 * 约定：
 * - 本表为唯一事实源：改文案重启即生效（始终覆盖策略）
 * - 键为 content-type uid（api::xxx.xxx）或组件 uid（elements.card 等），
 *   与 strapi.contentTypes / strapi.components 的键一致
 * - 新增字段必须同步补文案：web/tests/field-descriptions.test.ts 会校验
 *   全量字段覆盖（漏写即测试红）
 */
module.exports = {
  /* ---------------- content-types ---------------- */

  'api::page.page': {
    title: '页面标题：后台列表显示，并作为导航与 SEO 的文字回退，不直接出现在页面上。',
    slug:
      '页面网址路径（仅限英文字母、数字与 - _ . ~）。主站页如 services 即 /services；子站页自动加 /huaqiao 前缀。',
    site: '所属站点。main=主站（www.example.com），hq=子站。',
    sections:
      '页面内容区块：点击「添加组件」逐段搭建页面，上下顺序即前台展示顺序，可拖动调整。',
    navTitle: '导航菜单上的显示文字；留空则用页面标题。',
    navOrder: '导航排序数字，数字小的排前面（如 10、20、30）。',
    navHidden: '勾选后不出现在导航菜单，但页面本身仍可通过网址访问。',
    navParent: '选择上级页面后，本页会成为该页导航项下的二级菜单。',
    ctaLabel: '页头右上角按钮文字；留空用全局设置的默认按钮文字（如「合作咨询」）。',
    ctaUrl: '页头右上角按钮的跳转链接；留空用全局设置的默认表单链接。',
    disclaimer:
      '页面底部的灰色备注小字（如合规说明）；留空不显示。⚠️ 仅子站页与专题页的页脚显示本字段；主站页面页脚不显示（主站页脚固定用全局设置的默认备注）。',
    seo: '搜索引擎优化设置：搜索结果标题/摘要/分享配图等，见展开后的各项说明。',
  },

  'api::landing-page.landing-page': {
    title: '专题页标题：后台列表显示，并作为导航与 SEO 的文字回退。',
    slug:
      '专题页网址路径（仅限英文字母、数字与 - _ . ~），如 whitepaper 即 /whitepaper；不得与普通页面的路径重名。',
    site: '所属站点。main=主站，hq=子站。',
    navSimple:
      '勾选后此页顶部使用简化导航（只显示下方配置的锚点链接），适合对外投放的专题页。',
    navLinks: '简化导航里的链接项（文字 + 地址）；地址常用页面内锚点，如 #overview。',
    navTitle: '导航菜单上的显示文字；留空则用页面标题。',
    navOrder: '导航排序数字，数字小的排前面。',
    navHidden: '勾选后不出现在导航菜单，但页面本身仍可通过网址访问。',
    navParent: '选择上级页面后，本页会成为该页导航项下的二级菜单。',
    ctaLabel: '页头按钮文字；留空用全局设置的默认按钮文字。',
    ctaUrl: '页头按钮的跳转链接；留空用全局设置的默认表单链接。',
    disclaimer: '页面底部的灰色备注小字；留空不显示。',
    sections:
      '页面内容区块：点击「添加组件」逐段搭建页面，上下顺序即前台展示顺序，可拖动调整。',
    seo: '搜索引擎优化设置：搜索结果标题/摘要/分享配图等。',
  },

  'api::news-item.news-item': {
    title: '新闻标题，显示在动态列表卡片与详情页；建议 30 字内（上限 255 字）。',
    slug: '详情页网址（/news/xxx），保存时自动从标题生成，可手动修改。',
    cover: '封面图，显示在动态列表卡片与详情页顶部。详情页显示约 820×460（16:9）；建议上传 1640×920 左右（2 倍高清），宽高比 16:9。',
    excerpt: '摘要，显示在列表卡片正文区；建议 120 字内（上限 500 字，供旧数据迁移过渡）。',
    body: '正文内容（富文本），仅在详情页显示；链接到外部报道的新闻可留空。',
    category:
      '分类标签。report=研究报告，event=活动预告，coverage=媒体报道。⚠️ 前台暂无显示位置：动态列表卡片与详情页当前均不显示分类，仅供后台列表管理与筛选。',
    externalUrl:
      '外部报道原文链接；填写后列表的「阅读全文」会新窗口跳转到该链接，而不是打开站内详情页。',
    location: '动态发生地点，显示在列表时间后面（如「2026-07-01 · 深圳」）；留空只显示时间。',
    displayDate:
      '对外展示的日期（如 2026-06-30），可与下面的发布时间不同（如沿用报道原始日期）；留空按发布时间显示。',
    publishDate: '发布时间：列表排序依据，最新的排最前面。',
  },

  'api::insight-entry.insight-entry': {
    title: '洞察内容标题，显示在洞察列表卡片上。',
    slug: '条目标识（保存时自动从标题生成，可改）；同一标识不可重复。',
    category:
      '内容分类。whitepaper=白皮书/产业报告，market=市场研究，standard=服务标准，certification=测评认证。',
    excerpt: '简介，显示在列表卡片的正文区。',
    link: '「点击查看」的跳转地址：站内页填 /whitepaper 这类路径，外部资源填 https:// 开头完整链接。',
    publishDate: '发布时间：列表排序依据，最新的排最前面。',
  },

  'api::site-config-main.site-config-main': {
    siteName: '网站名称（品牌名），显示在页头与页脚。',
    siteTagline: '副标题：一句话品牌定位，页头品牌下方显示。',
    formUrl: '全局默认表单链接：页头按钮与行动号召条按钮在页面未单独设置时的跳转地址。',
    ogImageDefault:
      '社交分享默认配图：分享到微信/LinkedIn 等平台时显示；单页未单独设置分享图时使用。分享卡片显示比例约 1.9:1，建议上传 1200×630。',
    formCtaLabel: '全局默认按钮文字（如「合作咨询」）；页面未单独设置时使用。',
    footerTagline: '页脚品牌区的标语文字。',
    contactEmails: '页脚联系邮箱列表，可添加多个，按顺序显示。',
    footerLinks: '页脚链接条目（显示文字 + 跳转地址），可添加多个。',
    companyName: '公司名称，用于页脚署名。',
    icpBeian: 'ICP 备案号，显示在页脚最底部。',
    footerNoticeDefault: '页脚默认备注（如版权声明）；页面未单独设置时使用。',
  },

  'api::site-config-hq.site-config-hq': {
    siteName: '子站名称，显示在页头与页脚。',
    siteTagline: '子站副标题，页头品牌下方显示。',
    companyName: '公司名称，用于页脚署名。',
    logo: '子站 Logo 图（方标），显示在页头左侧与页脚。页头显示 44×44 圆角方标；建议上传 88×88 左右（2 倍高清），透明底 PNG/SVG。',
    ogImageDefault: '子站页面分享到社交平台时的默认配图。分享卡片显示比例约 1.9:1，建议上传 1200×630。',
    backLabel: '子站顶部「返回主站」的文字。',
    backUrl: '顶部返回主站按钮的跳转地址。',
    formUrl: '子站默认表单链接：按钮在页面未单独设置时的跳转地址。',
    formCtaLabel: '子站默认按钮文字；页面未单独设置时使用。',
    footerLinks: '子站页脚链接（显示文字 + 跳转地址），可添加多个。',
    footerNoticeDefault: '子站页脚默认备注（如版权声明）。',
  },

  /* ---------------- sections 区块组件 ---------------- */

  'sections.hero': {
    eyebrow: '眉题：标题上方的小号文字（如「GLOBAL NETWORK」）。',
    heading: '主标题；可给部分文字加 <em> 标签形成彩色渐变强调。',
    lead: '标题下的引导语段落。',
    detail: '补充说明：左侧带蓝色竖线的段落，显示在引导语下方。',
    metaRows: '键值信息行（名目 + 内容），显示在引导语下方，如「发布机构 · 示例机构」。',
    actions: '标题区按钮，最多 2 个（如「项目咨询」「了解详情」）。',
    badges: '信任徽标：一行小胶囊文字（如「国家高新技术企业」）。',
    rightPanel: '右侧面板：可切换图片、自动轮播、数据卡等形态，见展开后的「面板形态」说明。',
    theme: '视觉主题。home=首页深色大图首屏，content=内容页浅色首屏，cover=白皮书封面页形态。',
  },

  'sections.card-grid': {
    head: '区块标题组：眉题 + 大标题 + 说明。',
    cards: '卡片列表，按下方「布局」选择的形态排列；每张卡的内容见卡片展开项。',
    theme: '区块底色。default=白色，tint=浅蓝灰，navy=深蓝。',
    layout:
      '卡片布局形态。grid=三列悬停变色卡，detail=三列白底详情卡，layer=四列深色产业分层卡，deliverable=四列蓝顶条合作方式卡，numbered=三列圆角编号卡，row=通栏行式卡，research=研究方向卡，benefit=政务收益卡，catalog=服务目录卡，partner=伙伴类型卡。',
    columns: '列数。auto=按布局默认，3=三列，4=四列。',
    anchor: '锚点 ID：供导航或按钮跳转到本区块（填英文串，链接处用 #英文串）。',
    footerAction: '卡片网格下方的居中尾按钮（如「出海服务咨询」）；留空不显示。',
  },

  'sections.content-grid': {
    head: '区块标题组：眉题 + 大标题 + 说明。',
    kind:
      '内容类型。insight=洞察三卡预览，publication=出版物卡片，news=最新动态（自动取新闻列表），insightList=洞察内容列表（自动取洞察条目）。',
    cards: '手动卡片列表（insight/publication 等形态使用；news/insightList 为自动取数，无需填）。',
    featured: '勾选后第一张卡片使用突出样式（首卡放大强调）。',
    linkCards: '勾选后整张卡片可点击，跳到卡片设置的链接。',
    newsLimit: '类型为「最新动态」时显示的条数（如 3）。',
    moreLabel: '列表下方的尾链文字（如「查看全部动态 →」）；留空不显示。',
    moreUrl: '尾链跳转地址（如 /news）。',
  },

  'sections.cta-band': {
    head: '区块标题组（备用来源，一般留空）：前台优先读上方「眉题 / 主标题 / 说明文字」三个字段，仅当对应字段留空时才回退读本分组。',
    eyebrow: '眉题：标题上方的小号文字。',
    heading: '行动号召主标题（如「把专业能力连接到全球客户」）。',
    text: '标题下的说明文字。',
    buttons: '按钮，1-2 个（如「提交伙伴申请」）。',
    tip: '按钮下方的灰色小字提示（如提交后的处理说明）。',
    formUrlOverride: '表单链接覆盖：填写后本区块按钮跳转到此地址，而非全局默认表单。',
    anchor: '锚点 ID：供导航跳转到本区块（如 join，链接处用 #join）。',
  },

  'sections.logo-wall': {
    head: '区块标题组（如「生态伙伴」），显示在四色分组卡上方。',
    groups: 'Logo 分组卡片列表：每组一张彩色卡片（上方小字 + 主标题 + Logo 格），按顺序四列排开。',
  },

  'sections.process-flow': {
    head: '区块标题组。',
    steps: '步骤卡片：按填写顺序展示流程，每步含步骤名与说明。',
    orientation: '排列方向。horizontal=横向多列，vertical=纵向逐行。',
    theme: '区块底色。default=白色，tint=浅蓝灰。',
  },

  'sections.signal-band': {
    items: '信号条分格：每格一个数字/短句 + 说明文字，横向排列在深色条带上。',
  },

  'sections.solution-list': {
    head: '区块标题组。',
    solutions: '解决方案折叠卡列表：默认收起显示摘要，点击展开图文详情。',
  },

  'sections.split-media': {
    head: '左栏标题组：眉题 + 大标题 + 说明。',
    lead: '左栏引导语（备用）：若上方标题组里填了「说明」文字，则优先显示标题组的、本字段不显示。',
    checks: '左栏要点列表：支持 ✓ 对勾、◆ 菱形、编号等样式，见展开项。',
    actions: '左栏按钮，最多 2 个。',
    rightPanel: '右栏面板：可切换图片、自动轮播、数据卡等形态。',
    theme: '区块底色。default=白色，tint=浅蓝灰，dark=深蓝色背景。',
  },

  'sections.stat-strip': {
    head: '区块标题组。',
    stats: '数字指标格：每格一个大数字 + 说明（如「20+ 生态伙伴」）。',
  },

  /* ---------------- elements 元素组件 ---------------- */

  'elements.card': {
    label:
      '卡片左上角小标签（如序号「01」或类别名）。仅详情卡（detail）/产业分层卡（layer）/政务收益卡（benefit，作单字图标）/服务目录卡（catalog）布局显示；悬停变色卡/编号卡/合作方式卡/伙伴卡布局不显示。',
    icon: '卡片图标图片。⚠️ 仅研究方向卡（research 布局）显示：卡左上 52×52 正方形；建议上传 104×104 左右（2 倍高清），透明底 PNG/SVG；其他布局填了不显示。',
    tag: '卡片左上角的类别小字标签（仅内容卡的洞察三卡形态显示，如「REPORT」）。',
    heading: '卡片标题（必填）。',
    body: '卡片描述文字。',
    list: '卡片内的要点列表（词条 + 说明），仅详情卡（detail）布局显示。',
    link: '卡片链接地址：仅悬停变色卡（grid 三列）与政务收益卡（benefit）显示为卡尾链接，或内容卡勾选「整卡可点击」时作整卡跳转地址；其他布局填了不显示。',
    ctaText: '卡尾链接的显示文字（如「立即了解 →」），与链接地址同场景生效（悬停变色卡/收益卡/整卡链接，留空显示「了解详情 →」）；其他布局填了不显示。',
    footnote:
      '卡片底部的灰色备注/结论行：仅产业分层卡（layer）与政务收益卡（benefit）布局显示；流程步骤卡中作每步下方的交付行。',
  },

  'elements.section-head': {
    eyebrow: '眉题：大标题上方的小号文字（常用英文点缀，如「CORE SOLUTIONS」）。',
    heading: '区块大标题（必填）。',
    lead: '标题下的说明文字。',
    align: '对齐方式。center=居中，left=左对齐。',
  },

  'elements.action': {
    label: '按钮文字（必填），如「合作咨询」。',
    type: '按钮样式。primary=蓝底白字主按钮，secondary=白底描边次按钮，outline=透明描边。',
    url: '跳转地址：站内填 /services 这类路径，外部填 https:// 开头完整链接（自动新窗口打开）。',
  },

  'elements.list': {
    style:
      '列表样式。plain=无前缀，diamond=蓝色 ◆ 前缀（子站），numbered=圆形编号（子站），check=蓝色 ✓ 对勾，cards=两列图标卡（左图标右文字，浅蓝圆角卡）。',
    items: '列表项：每项一个词条 + 说明文字。',
  },

  'elements.slide': {
    image: '轮播图片；多张图自动轮播切换。未传图的条目不会在前台显示（不拦保存，可先存后补图）。页面显示约 640×425（3:2）；建议上传 1280×850 左右（2 倍高清），同组多张宽高比一致，切换不跳高。',
    caption: '图片底部深色渐变条上的说明文字。',
  },

  'elements.media-panel': {
    kind:
      '面板形态。image=普通图，imageCard=深色图卡（底部渐变含标题说明），carousel=自动轮播，showcase=深蓝容器大图，govCard=白底蓝顶数据卡（要点清单），eventCard=白底蓝顶事件卡（卡顶封面 + 标题 + 尾链，联盟页新闻事件专用），screen=深色应用界面格，cover=CSS 书封（白皮书），panel=深藏青键值面板，compliance=米黄合规卡。',
    image:
      '面板主图（image/imageCard/showcase/eventCard 等形态使用）。白底事件卡（eventCard）作卡内最顶封面（约 560×315，16:9 横版）；showcase 半栏显示约 580×330（16:9）、图卡类约 640×425（3:2）；建议按 2 倍上传高清。',
    slides: '轮播图片列表：仅在「形态」选了「自动轮播」(carousel) 时才需要填（1-5 张），其他形态一律留空、无需理会。页面显示约 640×425（3:2）；建议每张 1280×850 左右（2 倍高清），宽高比保持一致。',
    interval:
      '轮播速度：每张图停留多久切换。2000=2 秒（快），3000=3 秒（默认），4000=4 秒，5000=5 秒，6000=6 秒，8000=8 秒（慢）。',
    eyebrow:
      '面板眉题小字。仅数据卡（govCard）/事件卡（eventCard）/合规卡（compliance）/书封（cover）形态显示；普通图/图卡/轮播/大图/应用界面/键值面板形态不显示。',
    title: '面板标题（图卡底部标题/数据卡大标题/应用界面标题条等，多数形态显示）。',
    caption: '面板说明文字（图卡底部/数据卡正文/应用界面标题条副文字等）。',
    kvRows:
      '键值数据行：仅键值面板（panel）形态显示参数清单（如「节点数 · 28」）；书封（cover）形态取第一行作底部出版方署名；其他形态不显示。',
    miniItems: '小信息格：仅应用界面（screen）形态显示（名目 + 内容小卡片）；其他形态不显示。',
    checks: '面板要点列表：仅数据卡（govCard）与合规卡（compliance）形态显示；其他形态不显示。',
    link: '面板尾链地址。仅数据卡（govCard）/事件卡（eventCard）/键值面板（panel）形态显示；其他形态填了不显示。',
    ctaText:
      '尾链显示文字（如「查看全部动态 →」）：与链接地址同场景生效（数据卡/事件卡/键值面板，两者都填才显示）；填站内路径（如 /news）不新窗口打开。',
    linkPrimary:
      '勾选后尾链按蓝底主按钮样式显示。仅数据卡（govCard）/事件卡（eventCard）生效；键值面板的尾链无此样式。',
  },

  'elements.logo-item': {
    name: '伙伴名称（必填）：未上传 Logo 图时以此名称文字卡片显示。',
    image: '伙伴 Logo 图，彩色卡内白色小格显示（约 80×48）；建议上传 160×96 左右（2 倍高清），透明底 PNG；留空显示名称文字卡片。',
  },

  'elements.logo-group': {
    label: '分组上方小字（如「IDC 圈及其生态伙伴」），彩色卡内白色半透明显示；留空则本组只显示主标题。',
    title: '分组主标题（如「IDC 产业」），显示在上方小字下方，白色加粗。',
    summary:
      '分组简介：显示在本张彩色卡片主标题下方的一句说明文字（如「联合头部 IDC 与数据中心服务商，提供基础承载能力」），用于向访客介绍这组伙伴是做什么的；最多 100 字，留空则卡片不显示简介。',
    logos: '本组的 Logo 列表（卡内白色小格三列排布），可增删、拖拽排序。',
  },

  'elements.solution-item': {
    title: '解决方案名称（必填），显示在折叠卡标题行。',
    summary: '一句话摘要，显示在折叠卡标题下方；最多 150 字。',
    logo: '方案方 Logo 小图，折叠卡标题行显示 44×44；建议上传 88×88 左右（2 倍高清），透明底；留空以方案名前两个字生成文字标。',
    cover: '折叠卡右侧的封面缩略图，显示 96×54（16:9）；建议上传 192×108 左右（2 倍高清）。',
    body: '展开后的图文详情（富文本）。',
  },

  /* ---------------- shared 共享组件 ---------------- */

  'shared.stat-item': {
    value: '大数字（如「20+」「9 年」）。',
    label: '数字下方的说明文字。',
  },

  'shared.meta-row': {
    label: '左侧名目（如「发布机构」）。',
    text: '右侧内容（如「示例机构」）。',
  },

  'shared.term-item': {
    term: '词条名（如「全球 IDC 资源」）。',
    text: '词条的说明文字。',
    icon: '列表项图标（仅 cards 两列图标卡样式显示）：卡内左侧显示约 24×24；建议上传 48×48 左右（2 倍高清），透明底 PNG；留空时前端按顺序显示内置默认图标。',
  },

  'shared.badge': {
    text: '徽标文字（如「国家高新技术企业」）。',
  },

  'shared.kv-row': {
    key: '左侧名目（如「节点数」）。',
    value: '右侧数值（如「28」）。',
  },

  'shared.seo': {
    title: '搜索结果里显示的标题；留空用页面标题。',
    description: '搜索结果里显示的摘要描述文字。',
    ogImage: '分享到微信/LinkedIn 等平台的配图；分享卡片显示比例约 1.9:1，建议上传 1200×630；留空用全局默认图。',
    noindex: '勾选后提示搜索引擎不要收录本页（一般不勾）。',
  },

  'shared.contact-email': {
    email: '联系邮箱地址。',
  },

  'shared.footer-link': {
    label: '链接的显示文字。',
    url: '跳转地址：站内填路径，外部填 https:// 开头完整链接。',
  },
};
