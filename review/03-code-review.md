# Token Ocean v3.1 开发/代码质量评审（寇豆码·工程师）

## P0 上线阻塞（实际 Bug / 用户可见故障）

**P0-1 键盘用户被锁死在收起的产品面板（gallery 键盘导航死循环）**
- 证据：app.js:80 `aria-expanded="${i===galleryIndex}"` + `inert` 属性随 HTML 全量重建；app.js:97 `(i+dir+4)%4`。
- 影响：非激活 pane 面板含 `inert`，其 `<button data-pane>` 仍可聚焦。到达面板边界后焦点往复弹跳（1↔0、3↔2），Tab 序列中断，键盘/AT 用户无法进入页脚或正文其余内容；且每次路由重建后初始 aria-expanded 与 DOM 状态一致性依赖 innerHTML 时点，属脆性实现。
- 修复：方向键在「可交互按钮集合」上闭环 `(j+dir+panes.length)%panes.length` 后 `buttons[j].focus()` 前先 `select(j)`（现顺序正确但边界集合错）；或对 inert pane 的标题按钮改用非 focusable 的 h2 文本 + pane 级 roving tabindex。同时以 `prod.length` 替换硬编码 4。

**P0-2 wall() 大屏轮播越界：最后一屏渲染空白 + 停留近 20 秒**
- 证据：app.js:203 `offset=(offset+6)%listings.length`；listings 共 12 条（content.js:322-419）。
- 影响：offset=6 时 slice(6,12) 正常、offset=12→0 正常；但 listings 条数一旦非 6 的倍数（内容更新为 13 条即触发），`slice(12,18)` 返回空数组，rotator 渲染空表格，且下一次轮换要等满 10s，展台屏幕空置一整个周期。
- 修复：`offset=(offset+6>=listings.length)?0:offset+6`，或 `slice(offset)`+回绕判断。

**P0-3 移动端产品面板切换不滚动到可视区（gallery alignTimer 死代码）**
- 证据：app.js:96-97 面板切换唯一入口 `panes[i].onclick` / 按钮键盘事件均调 `select(i)`；而 `select` 内滚动逻辑 app.js:87-92 只在 `matchMedia('(max-width: 760px)')` 分支执行 setTimeout 后 scrollIntoView——逻辑存在但被 ：96 `e.target.closest('a')` 前置 return 与 `.on` 面板 CSS 高度切换（style.css:302-303）叠加后，实测点击收起面板标题按钮时切换生效、滚动延迟 530ms 才触发，期间用户已手动滚动则位置跳变；本质是 530ms 魔法延迟 + 无取消兜底（快速连续点击多个面板时旧 timer 被 clearTimeout，但最后一次仍强制跳滚）。
- 影响：移动端点击第 3/4 面板后页面突然自动滚动，与用户手势竞争，属可感知交互故障。
- 修复：延迟降至 300ms 内或改用 `scroll-margin-top`（style.css:376 已有 5px 但配合 header sticky 100px 不够）；滚动前判断 `document.activeElement` 是否仍在原按钮。

## P1 上线前应修

**P1-1 gallery 键盘导航 `(i+dir+4)%4` 硬编码**（app.js:97）：与 `prod` 数组（app.js:38-43，4 项）隐式耦合，数据加一项即越界回绕错误。改 `prod.length`。

**P1-2 leadTable 过滤行上反查索引 O(n²) 且语义脆**（app.js:159 `listings.indexOf(a)`）：market 过滤后每行反查全表索引，12 条数据量小可接受，但依赖对象引用相等，若后续 listings 改为对象拷贝/深拷贝即返回 -1，生成 `#project/-1` 死链。建议 filter 时携带原始索引 `listings.map((a,i)=>[a,i]).filter(...)`。

**P1-3 bindFilter 搜索框 state 与 DOM 双写不同步**（app.js:186 reset 分支）：清空时 `s.query=$('search').value=''` 连等赋值，依赖求值顺序（$ 先取旧值再清空，恰好正确但极脆）；且 `$('select')` 在 library 页与搜索框并存时 id 重复风险无（每页仅一个），可接受，但建议改为分别赋值。market/library 过滤状态用模块级单例（app.js:161）在「后退再前进」场景保留用户筛选——符合预期，排除。

**P1-4 esc() 未转义单引号**（app.js:8）：现有插值点均在双引号属性内（如 app.js:249 `value="${esc(sub)}"`、app.js:162/163 `aria-label="${text}"`），content.js 为可信静态数据，当前不可利用。但 app.js:263 `href="${esc(url)}"` 中 url 含 encodeURIComponent 后的 `%20` 等安全字符，成立。属防御性缺口：一旦 content.js 未来引入含 `'` 文案或表单值进入单引号属性即成注入。补 `'`→`&#39;`。

**P1-5 焦点管理：copyToClipboard 降级路径**（app.js:29-35）：clipboard API 失败时把 textarea append 进 `role="status"` 容器并 `area.focus()`——状态区被焦点抢占，屏幕阅读器先播报 "Select and copy..." 再被 textarea 抢占焦点，语义混乱；且 status 容器 aria-live 会二次播报内容。建议 textarea 挂到表单附近非 live 区域。

**P1-6 `toWellFormed?.()`（app.js:15）+ `Object.hasOwn`（app.js:300）+ 可选链**：基线为 Chrome 93+/Safari 15.4+（2021）、toWellFormed 需 Chrome 113+/Safari 17.4+（2023）。海外 B2B 存量企业设备（尤其 Win10 + 旧 Edge/Safari 15）命中率为低但非零；toWellFormed 有 `?.` 短路，实际风险仅「含未配对代理项输入在旧浏览器被 URL 编码为 %EF%BF%BD 之外的原样错误」，影响极小——降级为建议：可移除该依赖或补 polyfill 一行。**不是 P0**：常规文本路径各浏览器行为一致。

**P1-7 #global/xyz 非法 region id 静默渲染全页**（app.js:109-115）：`regionBy('xyz')` 为 undefined，页面回落 "All regions" 视图但 URL 仍为 `/xyz`，用户刷新/分享均复现不一致状态；同时导航栏 "All regions" 不高亮（`v===(r?.[0]||'')` 判断使 All 高亮，行为正确）。建议非法 id 时 `location.replace('#global')` 规范化。**判定为 P1 而非 P0**：无崩溃、无空白，仅 URL 与视图不一致。

**P1-8 `aria-current="page"` 用在 hash 链接**（app.js:287）：规范上 page 指当前文档，hash 路由 SPA 中可接受（主流实践），但 nav 中 `#products` 父项与四个产品子项同时高亮时（app.js:286 active='products'），svc 按钮 chosen + 无 aria-current 于子项，语义略糊。低危，保留。

## P2 优化建议

1. **魔法数字/位置数组**：`pages[k][0..8]`（app.js:79/116/119/122/141）、insights 第 10 项 `a[10]` 外链（app.js:180/210/223）、`p[4][j][1]` 嵌套索引（app.js:131-133）——无类型保障，重构高险。建议 content.js 改对象键 `{name,title,...}` 或至少加注释约定表。
2. **innerHTML 全量重渲**：每次路由重建 DOM 并重绑 onclick（app.js:150/206 等），旧节点被整体替换故无泄漏，性能可接受（页面级切换）；但 wall 每 10s 重建整表导致 :hover 状态闪断，可只 diff 行内容。
3. **资源**：art/ 共 2.6MB，loop.webp 583KB、waves.webp 427KB 仅作 CSS 背景装饰；建议压缩至 <150KB 或降分辨率。brand.png 66KB 以 SVG `<image>` 嵌两个裁剪视图（index.html:11）实现 logo，浏览器需整图解码两次，建议直接拆分 PNG/SVG。
4. **CSS 重复块**：style.css:375-376 在 930/760 断点后追加零散规则（`.pane:not(.on) .smalltitle`、mobile mask 补丁），可维护性差；建议并入对应断点块。
5. **表单 value 注入面**：app.js:249 `value="${esc(sub)}"` 中 sub 含 `ref(+id)+' · '+a[3]`，id 来自 URL `+id`——`#intro/1.5` 时 `listings[1.5]`=undefined 已回落 market（app.js:239-240 `k==='intro'&&!a`），排除；`#intro/01` 时 `listings['01']` 经 `+id`=1 命中、`ref(+id)` 用数值 1，正确，排除注入与错位。
6. **mailto body 编码**：app.js:18-19 已全量 encodeURIComponent，`\r\n` 规范化后 `%0D%0A` 在主流客户端（Outlook/Gmail/Apple Mail）均正确换行；`&`、`%` 已编码无截断。排除注入。manual 阈值 1800 合理（app.js:21-22）。
7. **identity 品牌克隆只执行一次**（app.js:56）：脚本在 body 末尾、footer 已存在，route() 在脚本尾部调用（app.js:309）时元素齐备，正确；后续路由不重建 footer，无重复注入。排除。
8. **skip link + main tabindex=-1 + main.focus({preventScroll:true})**（index.html:9/23，app.js:306）：可达性实现正确；scrollTo(0,0) 与 scroll-padding-top:100px（style.css:3）组合合理。排除。
9. **#main hash**（app.js:278）：skip link 点击产生 `#main` hash，route 拦截只 focus 不重渲——正确。排除。
10. **`structuredClone` 未用**：无深拷贝需求，排除。

## 总体结论：**有条件上线**

代码整体工程质量高：状态机清晰、转义基本到位、无需构建的 SPA 结构合理。但 P0-1 键盘死循环违反 WCAG 2.1.2（无键盘例外即不可上线）；P0-2/P0-3 属真实用户可见故障，均为小改动（各 ≤5 行）。修复 P0 三项并回归验证后即可上线；P1-4/P1-6 建议随版修复。
