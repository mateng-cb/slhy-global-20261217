# 06 · 兼容性代码级基线核查（Token Ocean Portal v3.1）

评审人：寇豆码 · 工程师 ｜ 对象：public/ 下 style.css(390行)、app.js、index.html、content.js ｜ 纯静态无构建无 autoprefixer，所有前缀须手写。

上轮已报 JS 基线（toWellFormed / Object.hasOwn / 可选链）不重复展开，仅一行汇总：`toWellFormed` 有 `?.()`+`??` 守卫可安全降级；`Object.hasOwn` 无守卫（详见 P0-1）；可选链/?? 基线 Chrome 80+/Safari 13.1+ 达标。

---

## P0（核心功能在目标基线内破裂）

**P0-1 Object.hasOwn 无守卫 → iOS Safari 15.0–15.3 及企业旧 Chrome 全站空白**
- 证据：app.js:300 `Object.hasOwn(topics,k)` 位于路由 else-if 链中，初始加载 k='home' 也会求值到该行。Safari<15.4、Chrome 84–92、Firefox≤91 无此 API → TypeError → route() 中断 → main 永不渲染，**首屏即白屏**（非仅 brief 页）。
- 范围：iOS Safari 15.0–15.3（目标矩阵"iOS 15+"含此区间）、企业 Chromium 84–92。
- 修复：app.js 顶部加 1 行 polyfill：`if(!Object.hasOwn)Object.hasOwn=(o,k)=>Object.prototype.hasOwnProperty.call(o,k)`；或文档中将基线明确抬高至 Safari 15.4+。

## P1（视觉/交互明显降级）

**P1-1 mask-image 全部无 -webkit- 前缀（4处）**
- 证据：style.css:70 `.models .object`（radial 环形渐隐）；149 `.orb img`（radial 渐隐）；299 `.ocean`（移动端 linear 顶部渐入）；376 移动端补丁两处（含 `!important`）。无前缀时旧浏览器整条声明丢弃 → mask 完全失效。
- 失效表现：70 处 ring.webp 依 mix-blend-mode:screen 遮蔽纯黑底，失效后仅残留非纯黑边缘的**方形边界**（⚠ 中度）；149 处 orb 图四角出现**方形硬边**；299 处移动端海浪图顶部**硬切横缝**（最刺眼）；376 处同 299。
- 范围：Chrome<120（企业 LTS/WebView）、iOS Safari 15.0–15.3。Safari 15.4+ 支持**无前缀** mask-image（团队此前"Safari 全系需前缀"认知已过时，建议按 15.4 划线）。
- 修复（每处成对声明）：`-webkit-mask-image:<同值>;mask-image:<同值>;` 共 4 处 6 行。

**P1-2 100dvh 无回落 → 移动菜单可能溢出不可达**
- 证据：style.css:253 `#nav{max-height:calc(100dvh - 72px)}`。dvh 需 Safari 15.4+/Chrome 108+/FF 101+；旧浏览器整条 max-height 无效 → 展开菜单高度超屏，因菜单随 sticky header 定位无法滚出，**底部菜单项触不到**。
- 范围：iOS Safari 15.0–15.3、旧 Android WebView。
- 修复（级联回落）：`max-height:calc(100vh - 72px);max-height:calc(100dvh - 72px)`。

**P1-3 select 未加 -webkit-appearance → Safari 旧版双箭头**
- 证据：style.css:179 `select{appearance:none;padding-right:41px}` + `.select:after` 自绘箭头。无前缀 `appearance` 需 Safari 15.4+；旧 Safari 保留原生箭头 → **原生+自绘双箭头并排**。
- 范围：Safari≤15.3、iOS 15.0–15.3。
- 修复：`select{-webkit-appearance:none;appearance:none}`。

**P1-4 :focus-visible 旧浏览器焦点样式整体丢失**
- 证据：style.css:8 是全站唯一 focus 样式；:focus-visible 需 Chrome 86+/Safari 15.4+/FF 85+，不支持时该规则丢弃且无任何回落 → 键盘 Tab 无可见焦点（a11y 退化，上轮键盘问题在旧 Safari 上加重）。
- 范围：Safari≤15.3 桌面、企业旧 Chrome。
- 修复：`[a]:focus{outline:3px solid #00a1e9;outline-offset:4px}` 先声明通用 focus，再 `:focus:not(:focus-visible){outline:none}` 收窄，保留 :focus-visible 行。

## P2（长尾浏览器/轻微差异）

- **P2-1 inset（59/73/84/112/299）**：Safari 14.1+/Chrome 87+，基线内 ✓；Safari 14 失效致 panecopy/pane:after 定位错乱，长尾。
- **P2-2 aspect-ratio（111/137/205）**：Safari 15+，基线内 ✓；Safari 14 下 .atlas/.blueprint 因子项 absolute **容器塌陷为 0 高**，地图/蓝图不可见。
- **P2-3 逻辑属性（margin-inline:14、padding-block:15/92/98/212/221/348、padding-inline:258/275/324/366-370、margin-block:102/195/317、border-block:217/382）**：Safari 14.1+，基线内 ✓；Safari 14 下 .shell 失去 `margin-inline:auto` **全站失去水平居中**，长尾但破坏性大，低值修复可不加（基线声明即可）。
- **P2-4 display:contents（322，仅≤760px）**：Safari≤15.x 将其子元素从可访问性树移除（16 修复）→ 移动端 regioninfo 的 h2/按钮对读屏不可见（视觉/键盘不受影响）；不支持的老浏览器回落为 flex 行，仅布局小瑕疵。
- **P2-5 inert（app.js:80/93）**：需 Safari 15.5+/Chrome 102+/FF 112+；失效时因 .panecopy 已有 `visibility:hidden`+`pointer-events:none` 双重兜底（style.css:84），隐藏面板**不可聚焦不可点击**，无新增焦点死循环，仅读屏冗余度降低。确认 inert 属冗余防御而非依赖项。
- **P2-6 scroll-padding-top(3)/scroll-margin-top(376)**：Safari 15.4+，旧版锚点落在 sticky header 下 ~100px 被遮。
- **P2-7 mix-blend-mode:screen+mask 组合（70）**：Safari 对 blend 前/后应用 mask 的合成顺序与 Chrome 有细微差异（边缘亮度略不同），纯视觉，可接受。
- **P2-8 WebP（art/*.webp，index.html:7 preload、app.js:65/70/78、css:168/205/208/209/220/224/334/348-350）**：Safari 14+/iOS 14+；企业旧 macOS（Safari 13）主视觉图缺失（有 alt/渐变底色兜底，不破裂）；建议长期提供 PNG <picture> 回落。
- **P2-9 SVG `<image href>` 双裁剪 logo（index.html:11）**：SVG2 href 需 Safari 12+/Chrome 50+，基线内 ✓；Safari 光栅缩放平滑度略差，字标可轻微发虚，可接受。
- **P2-10 字体栈**：--mono 回落 Consolas(Win)/monospace(Android)，.tr small 字号行高微漂；正文 "Helvetica Neue"→Windows Arial 字宽略宽换行点漂移，均轻微。
- **P2-11 overflow-wrap:anywhere(238/379)**：Safari 15.4+，邮件地址较短不致溢出。
- **P2-12 scrollIntoView smooth(90)/focus preventScroll(97,306)**：旧 Safari 忽略选项变瞬时跳转，功能不受损。
- **P2-13 width:max-content/fit-content(35/52/102)**：Firefox≤93 回落仅影响 footer 链接宽度，无碍。
- **P2-14 clipboard 降级（app.js:24-36）**：http 本地验收下 navigator.clipboard 不存在，`await undefined.writeText` 抛错入 catch → textarea 兜底可选中可复制，**降级路径确认可用** ✓。

## 检查过且低风险（一行一项）

- clamp()（40+ 处）：Chrome 79+/Safari 13.1+，基线内 ✓
- text-wrap:balance(10)/text-wrap:initial(296)：旧浏览器忽略，无害 ✓
- 多断点 grid 布局（20/92/133/160/182/338 等）：标准语法，全基线 ✓
- flex gap（18/22-24/37/40 等）：Safari 14.1+，基线内 ✓
- place-items(80/115/148)、isolation(49/64)、100vmax(231)：基线内 ✓
- clip-path:inset(0 -100vmax)(231)：现代全支持，box-shadow 全宽条纹技巧 ✓
- overscroll 未用；.regions/.tabs overflow:auto+nowrap：各断点已降字号，930–1120 有汉堡兜底 ✓
- details/summary + ::-webkit-details-marker(162-166)：全支持 ✓
- prefers-reduced-motion(372)：全支持 ✓
- position:sticky header(33)：body 直接子级无 transform/overflow 祖先，iOS Safari 历史触发条件不成立 ✓
- SVG stroke 动画：未用 SMIL，rippl e 为 CSS 动画 ✓
- JS 其余：matchMedia/Blob/URL.createObjectURL(270)/replaceAll(8)/flat(181)/FormData 展开(258)/toggleAttribute/t?.[i] 均基线内 ✓；date input min(251) 全支持 ✓；iOS 旧版 download 属性可能新开标签展示 txt，可接受
- content.js 纯 ES6 数据，无兼容点 ✓

## 兼容矩阵（✓支持 / ⚠降级可接受 / ✗破裂）

| 特性 | Chrome/Edge最新2 | Safari 15.4–17 | Firefox最新2 | iOS 15.0–15.3 | iOS 15.4+ | Android Chrome |
|---|---|---|---|---|---|---|
| mask-image 无前缀 | ✓(120+) | ✓(15.4+) | ✓ | ✗硬边 | ✓ | ✓ |
| mix-blend screen+mask | ✓ | ⚠合成差异 | ✓ | ✗ | ✓ | ✓ |
| inset / aspect-ratio | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 100dvh(253) | ✓(108+) | ✓(15.4+) | ✓ | ✗菜单溢出 | ✓ | ✓ |
| clamp/balance/逻辑属性/gap | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| display:contents(322) | ✓ | ⚠读屏(≤15.x) | ✓ | ⚠读屏 | ✓ | ✓ |
| appearance:none 无前缀 | ✓ | ✓ | ✓ | ✗双箭头 | ✓ | ✓ |
| :focus-visible(8) | ✓ | ✓ | ✓ | ✗无焦点样式 | ✓ | ✓ |
| inert(app.js:80/93) | ✓ | ⚠15.4缺,有兜底 | ✓ | ⚠有兜底 | ⚠→✓15.5 | ✓ |
| Object.hasOwn(300) | ✓ | ✓(15.4+) | ✓ | ✗**全站空白** | ✓ | ✓ |
| ?./??/replaceAll/toWellFormed守卫 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| clipboard(http)/createObjectURL | ⚠降级可用 | ⚠同 | ✓ | ⚠同 | ⚠同 | ⚠同 |
| WebP / sticky / SVG image href | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |

## 结论：有条件上线

目标基线内（Chrome/Edge 最新2、Safari 15.4–17、Firefox 最新2、iOS 15.4+、Android Chrome）核心功能全部可用。放行条件（合计 <20 行改动，不动结构）：
1. app.js 顶部加 Object.hasOwn 一行 polyfill（或将基线明文抬至 Safari 15.4+，二者必居其一）——消除 iOS 15.0–15.3 白屏；
2. 4 处 mask-image 补 `-webkit-` 前缀；
3. 100dvh 前补 `calc(100vh - 72px)` 回落；
4. select 补 `-webkit-appearance:none`；
5. :focus-visible 前补通用 :focus 回落。
完成 1 项即消除 P0；2–5 消除全部 P1。不完成 1 项则建议不建议上线。
