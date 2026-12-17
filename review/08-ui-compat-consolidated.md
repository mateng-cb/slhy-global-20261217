# Token Ocean 国际门户 v3.1 补充评审 · UI/UX 与设备兼容维度（综合）

- 评审日期：2026-12-17 ｜ 背景：用户指出首轮评审遗漏 UI 设计与设备兼容维度，补充评审
- 评审团：许清楚（UI/UX 走查）· 寇豆码（兼容性代码基线）· 严过关（三引擎×十视口实测矩阵）
- 分报告：`05-ui-ux-review.md` ｜ `06-compat-review.md` ｜ `07-device-matrix-review.md`（实测截图与原始数据留存 /tmp/tokentest/）

---

## 一、总体结论：维持「有条件上线」，新增 1 项 P0

**现代浏览器基线全绿（实测证明），旧浏览器长尾有致命雷（代码核查发现）。** 三引擎（Chromium 1.66 / WebKit 27.2 / Firefox 162）× 10 视口 × 6 路由 = 180 组合实测：零横向溢出、零 console 错误、零布局破裂，交互冒烟 8/8 通过——Chrome/Edge/Safari 17+/Firefox 最新版上站点质量扎实。但代码核查发现 `Object.hasOwn` 无守卫（app.js:300），Safari 15.0–15.3 / 旧 Chrome 上路由直接中断 → **首屏全站白屏**，一行 polyfill 修复。B2B 企业存量设备命中率不低，属上线必修。

## 二、P0（新增 1 项）

| # | 问题 | 证据 | 修复 | 工作量 |
|---|------|------|------|--------|
| UI-P0 | `Object.hasOwn` 在 Safari 15.0–15.3 / Chrome ≤92 抛 TypeError → route() 中断 → 全站白屏 | app.js:300（路由链内） | app.js 顶部一行 polyfill：`if(!Object.hasOwn)Object.hasOwn=(o,k)=>Object.prototype.hasOwnProperty.call(o,k)`；或在 README 明文声明基线 Safari 15.4+ | 1 行 |

## 三、P1（6 项，交叉验证后收敛）

| # | 问题 | 证据 | 修复 | 来源交叉 |
|---|------|------|------|---------|
| UI-P1 | mask-image 无 -webkit- 前缀：iOS Safari 15.0–15.3 / Chrome<120 视觉失效——移动端海浪图顶部硬切横缝（css:299，最刺眼）、orb 方形硬边（css:149）、models 面板（css:70） | 4 处 6 行 | 每处成对声明 -webkit-mask-image | 工程师提出；QA 实测确认 WebKit 27.2 无需前缀→**仅旧 Safari/Chrome 长尾问题** |
| UI-P2 | 100dvh 无回落：旧 iOS/WebView 移动菜单整条失效，底部菜单项（含 Contact Us）不可达 | style.css:253 | 先写 `max-height:calc(100vh - 72px)` 再 dvh 覆盖 | PM+工程师**独立发现，交叉印证**；QA 实测现代引擎 dvh 计算正确→长尾问题 |
| UI-P3 | select appearance:none 无前缀：旧 Safari 原生+自绘双箭头 | style.css:179 | 补 -webkit-appearance:none | 工程师 |
| UI-P4 | :focus-visible 是全站唯一焦点样式：旧浏览器键盘 Tab 无可见焦点 | style.css:8 | 先通用 :focus 再 :focus-not(:focus-visible) 收窄 | 工程师（加重首轮键盘死循环问题） |
| UI-P5 | 触控目标普遍低于 44×44px：footer 链接 23–30px、tabs 25px、pin 22px、.more 23px | 实测数值+css:30/55/173 | padding 提升 min-height 或伪元素扩热区 | PM 提出，QA **实测数值证实** |
| UI-P6 | Hero 文字叠图无对比防护：h1/deck 直压 sea.webp，波浪图案进入文案区时对比存疑 | css:49-56 | .pitch 下加白色渐变 scrim；上线前用真实截图核对比度 | PM 提出；QA 矩阵未测对比度→**未决，建议预防性加 scrim** |

**降级说明**：PM 预警的「横屏手机 hero/gallery 破裂」经 QA 实测 844×390 为堆叠布局无重叠破裂 → 降 P2（体验冗长而非破裂）；inert 旧浏览器失效有 visibility:hidden+pointer-events 双兜底且实测 25 步 Tab 零逃逸 → 降 P2。

## 四、实测维度亮点（可放心上线 modern 基线）

320px 小屏 hero 零截断；760px 以下 gallery 标题零溢出；汉堡菜单三引擎导航成功；#wall 平板布局正常；market 工具栏 390px 整齐堆叠；交互冒烟（下拉/筛选/表单下载/轮播）8/8 通过；QA 初轮 2 个 FAIL 复核后确认均为测试脚本自身缺陷，站点无辜。

## 五、对主报告（00）上线条件的修订

- **T1 扩充**：新增 UI-P0 polyfill（1 行）+ UI-P1~P4 兼容前缀/回落（合计 <20 行，均不动结构）——与原 T1 合并约 1.5 天。
- **T2/T3 扩充**：UI-P5 触控热区（一次性 padding 调整）、UI-P6 hero scrim+对比度实测。
- **P2 新增**：横屏断点优化、gallery 误触、scrollTo 平滑、mono/Arial 字体回落等，详见 05 报告。

## 六、最终综合判定（全七份报告）

**有条件上线。** 修订后的放行清单：原 10 项 P0 + UI-P0（白屏雷）= 11 项 P0；P1 合计约 10 项。现代浏览器体验已由 180 组合实测背书，风险集中在旧浏览器长尾与企业信任基础设施——两类问题都是小时级修复，完成 T1+T2 后可放心对外推广。
