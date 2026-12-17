# 05 · UI/UX 设计专项走查（许清楚 · PM）

对象：public/index.html / app.js / content.js / style.css(390行) / art/*。范围：视觉布局、交互状态、移动端专项、一致性品牌。上轮已录的 gallery 键盘死循环、530ms 跳滚不重复报。

## P0（体验阻断/布局破裂）
**未发现。** 各断点布局完整、无元素重叠不可用、无功能不可达（键盘问题已在上轮代码评审覆盖）。

## P1（明显体验损伤）
1. **横屏手机纵向尺寸失控**：断点仅按宽度划分，761–930px 宽（手机横屏）套用桌面纵向尺寸——hero min-height:clamp(476px,38vw,815px)（style.css:49）、gallery clamp(445px,34.8vw,685px)（css:63）在 390px 高的横屏视口各超一屏，sticky header（65–72px，css:34）再挤压。场景：iPhone/Android 横屏、分屏多任务。修复：增补 `@media(orientation:landscape) and (max-height:520px)` 降低两处 min-height 至约 80vh 内。
2. **触控目标普遍低于 44×44px**：.tabs button 约 37px 高（css:173）、.more 文字链约 23px（css:30）、footer 链接约 36px（css:317）、regions a 34px（css:321）、topicnav a 30px（css:355）、#hamb 约 29×36px（css:252）、beacon/pin 仅 22px（css:55）、#svmenu a 34px（css:256）。对照 iOS 44pt / Android 48dp。影响：移动端误触，五五开流量下损伤主路径。修复：统一 min-height:44px 或加 padding；beacon/pin 用伪元素扩热区至 44px。
3. **移动导航 dvh 无回落**：#nav max-height:calc(100dvh - 72px)（css:253）——iOS<15.4/旧 WebView 不识别 dvh 时整条声明失效，绝对定位下拉高于视口且随 sticky header 固定，底部项（含 Contact Us）无法滚达。修复：先写 `max-height:calc(100vh - 72px)` 再用 dvh 覆盖。
4. **Hero 文字叠图无对比防护**：h1/deck 直接压在 sea.webp 上（css:49–56），无 scrim，text-shadow 仅护 beacon 标签；deck 用 --muted #425c79，若波纹图案蓝色调进入左上区则对比不足。影响：桌面首屏第一印象。修复：`.pitch` 下加 `linear-gradient(90deg,#ffffffcc,transparent 55%)` 防护层；实际对比交任务#3 实测确认。

## P2（打磨项）
1. 375px 下 hero beacon 标签 2.8vw≈10.5px（css:300）低于可读下限，建议 clamp 下限提至 .78rem。
2. 路由切换 scrollTo(0,0) 硬跳顶（app.js:306），建议 smooth + reduced-motion 降级；同步 innerHTML 渲染无白屏（见"无问题"清单）。
3. gallery 展开态二次点击直接 location.hash 跳转（app.js:96），移动端易误触离页，建议展开态点击仅保持展开、跳转交给 Explore 按钮。
4. .smalltitle 移动端 display:none（css:310）丢失收起态摘要，建议改单行 ellipsis 保留。
5. focus-visible #00a1e9 在白底约 2.8:1（css:8）低于非文本 3:1，建议加深或复合描边。
6. wall 展台：字号 clamp 封顶 1.6rem（css:197–199）在 4K 远距偏小；QR 132px（app.js:201）远距扫码弱且无可读短链兜底；rotator 每 10s innerHTML 硬切无过渡。
7. select 长地名（South America）在移动端窄下拉可能截断（css:179），需实测确认。
8. --mono 缺 Linux 中间回落（css:2）；Arial 无 550 字重，Windows 标题渲染偏重（css:4,10），建议补字体栈（Menlo/Liberation Mono、Inter/Segoe 变量字体）。
9. details 手风琴无开合动画（css:162–166）；tabs 选中指示仅 3px 底边（css:173），可发现性一般。
10. #global/xyz 非法区域静默回落默认视图（app.js:109–114），无"未找到"反馈。

## 检查过且无问题（防重复劳动）
- 375/344px 极窄机型：440/370 双断点覆盖，按钮换行、pane.on 高度 383px、标题不截断、console 图标按序隐藏。
- 6 pin（atlas）+5 beacon（hero）各断点坐标推算无重叠；375px atlas 标签最小间距约 4px（紧但安全）；aspect-ratio 893/410 与 svg overlay 缩放一致。
- 移动 hero 文字上/图下堆叠 + mask 渐变（css:293–300），无文字压图；beacon 仍可点。
- 表单：paper 窄屏 padding、textarea rows=4、date 原生控件兼容、select appearance:none 与自定义箭头一致、autocomplete/maxlength/required 完整、草稿 mailto>1800 字符降级复制。
- 路由同步渲染无网络等待，无白屏；title/aria-current/焦点管理完整；project/read 非法 id 静默回落合理。
- market/library 空态 + Clear filters + aria-live 计数完整。
- 深色区块（regioninfo/ph2/ph3/ally）文字对比 >7:1；focus ring 在深底清晰（约 6:1）。
- 键盘与无障碍：Escape 关两级菜单、focusin 外关、skip-link、main tabindex=-1、inert 屏蔽未展开 pane、prefers-reduced-motion 全局禁动画且 wall 初始暂停。
- 4K/超宽：.shell 1680/.bar 1760 封顶 + 1950 断点，clamp 上限齐，无无限拉伸。
- 深浅色块节奏（白→gallery→白→深蓝→浅蓝 end→白 footer）统一，end 与 footer 间距合理。
- 标点一致：全站弯引号 ’、en-dash（TO–3xx）、em-dash 无混排。
- sticky header + scroll-padding-top:100px 覆盖桌面 92px/移动 65px bar。
- type=search 原生清除按钮（WebKit/Blink/新版 Firefox）。

## 结论：**有条件上线**
UI/UX 维度无 P0 阻断，桌面主路径、表单闭环、无障碍与品牌一致性达到可上线水准。放行条件：①修复 P1-1/2/3（横屏断点、触控目标、dvh 回落，均为低风险 CSS 改动）；②P1-4 hero 叠图对比经任务#3 实测确认，未确认前建议预防性加 scrim。P2 可随迭代处理。
