# 07 · 多引擎 × 多设备实测矩阵评审（严过关 · QA）

评审对象：`/Users/wxd/Downloads/TokenOcean_Portal_v3.1_Deploy/public/`（v3.1 部署包，未做任何修改）
方法：Playwright 1.66.0 驱动三引擎，本地服务 `http://127.0.0.1:8082`（8082 端口，后台运行）。临时脚本、截图、原始 JSON 全部留存于 `/tmp/tokentest/`（脚本 matrix.js / points.js / smoke.js / recheck.js；截图 shots/ 210 张约 52M；数据 results/）。

## 一、环境

| 引擎 | 版本 | 状态 |
|---|---|---|
| Chromium | Playwright 1.66.0（chromium-1259） | ✅ 可用 |
| WebKit | Playwright WebKit 27.2（webkit-2405，本次安装） | ✅ 可用 |
| Firefox | 162.0（playwright firefox v1586，本次安装） | ✅ 可用，附条件 |

- 安装失败记录：Firefox 首次启动 `Target crashed`，最小用例复现同样崩溃。定位为本机执行环境的内容沙箱兼容问题，**非站点缺陷**；加 `MOZ_DISABLE_CONTENT_SANDBOX=1` 后全程稳定，三脚本均以此配置运行。后续在普通终端复测无需该参数即可确认。
- WebKit 27.2 / Firefox 162 均为本次新下载（磁盘余量充足，网络正常），无安装失败。

## 二、矩阵结果表

覆盖：10 视口 × 6 路由 × 3 引擎 = 180 次导航，每次采集 console error/warning、pageerror、横向溢出（scrollWidth > innerWidth）、header/nav/footer/h1 可见性、视口截图。

**汇总：横向溢出 0 例；console error/pageerror 0 例；header/nav/footer/h1 在全部 180 组合可见。**

| 视口 | # | #factory | #global | #market | #contact | #wall |
|---|---|---|---|---|---|---|
| 1920×1080 | ✅×3 | ✅×3 | ✅×3 | ✅×3 | ✅×3 | ✅×3 |
| 1440×900 | ✅×3 | ✅×3 | ✅×3 | ✅×3 | ✅×3 | ✅×3 |
| 1280×800 | ✅×3 | ✅×3 | ✅×3 | ✅×3 | ✅×3 | ✅×3 |
| 820×1180（iPad Air 竖） | ✅×3 | ✅×3 | ✅×3 | ✅×3 | ✅×3 | ✅×3 |
| 1180×820（横） | ✅×3 | ✅×3 | ✅×3 | ✅×3 | ✅×3 | ✅×3 |
| 390×844 | ✅×3 | ✅×3 | ✅×3 | ✅×3 | ✅×3 | ✅×3 |
| 375×667 | ✅×3 | ✅×3 | ✅×3 | ✅×3 | ✅×3 | ✅×3 |
| 360×800 | ✅×3 | ✅×3 | ✅×3 | ✅×3 | ✅×3 | ✅×3 |
| 320×568 | ✅×3 | ✅×3 | ✅×3 | ✅×3 | ✅×3 | ✅×3 |
| 844×390（手机横屏） | ✅×3 | ✅×3 | ✅×3 | ✅×3 | ✅×3 | ✅×3 |

注：✅×3 = Chromium/WebKit/Firefox 三引擎均通过（无溢出、无报错、关键元素可见）。

## 三、重点断言逐项（a–i）

以下数值为 Chromium/WebKit/Firefox 实测一致的结果（三引擎差异仅 Firefox 横屏 hero 高 407px vs 双 WebKit 系 423px，属字体渲染差异，无破裂）。

**a) 320px 首页 hero 文案** — ✅ 通过。`.pitch h1` 渲染宽 285px（viewport 320，右边距 35px），scrollWidth=clientWidth 无内部截断；`.deck` 同为 285px 无截断；文档无横向溢出。断点 `max-width:440px/370px` 生效。

**b) ≤760px gallery 收起面板标题 nowrap** — ✅ 通过。390px 视口下四个面板标题按钮右缘均在 369px（容器右缘 390px，留 21px 余量），`white-space:nowrap` 未溢出；`.tabs` 亦无滚动需求。

**c) 汉堡菜单 + 100dvh** — ✅ 通过。#hamb 在 390px 正常显示；tap 后 `#nav.open` 生效（aria-expanded=true，菜单高 390.9px），6 个菜单项全部可见（行高 51px）；`100dvh` 三引擎均支持（#nav max-height 实测 772px = 844−72，dvh 计算正确）；点击「Global Network」后三引擎均成功导航至 `#global`（专项复核 recheck.js：tap 与 click 双路径验证，事件未被拦截）。
*备注：初轮脚本曾记录「点击后 hash 未变」，经专项复核确认为测试脚本 tap 目标判定问题，站点无缺陷。*

**d) 844×390 手机横屏** — ✅ 通过。hero 高 423px（top 73 → bottom 496）、gallery 高 445px 依次堆叠无重叠；panecopy（334×322）完整落在 gallery 内；文档无横向溢出。横屏下页面纵向滚动（941 > 390）为预期行为。

**e) #wall 820×1180 平板** — ✅ 通过。轮播表每页 6 行、宽 738px（820 视口内居中），无溢出；h1「Opportunity board」可见。

**f) market 工具栏 390px** — ✅ 通过。`.tools` 内 tabs（y=437）/select（y=496）/search（y=554）纵向堆叠换行整齐，各占 347px 全宽、高 48–49px，无错乱、无横向溢出。

**g) mask-image 生效性（WebKit 前缀实测）** — ✅ 通过，**无需补 `-webkit-` 前缀**。`.models .object`（ring.webp）computed style：WebKit 27.2 下标准属性 `mask-image: radial-gradient(...)` 与 `-webkit-mask-image` **均返回完整值**（radial-gradient closest-side, black 76% → transparent 100%）；Chromium/Firefox 同样双属性齐全。当前 CSS 仅写标准属性在本次实测的 WebKit 27.2 已原生支持。若需兼容更旧的 iOS/Safari（<15.4）建议仍补 `-webkit-mask-image`（见 P2-2），但部署包当前目标引擎下无功能影响。

**h) inert 属性行为** — ✅ 通过。未激活面板 `.panecopy` 均 `inert` 属性与 `element.inert===true` 双确认（WebKit 亦正确）；computed visibility:hidden + pointer-events:none 兜底；真实键盘 Tab 遍历 25 步（recheck.js）从未落入未激活面板按钮（landedInInactivePane=false，三引擎一致）；programmatic focus() 被正确拒绝。
*备注：初轮脚本「focus-accepted」为脚本先手动 remove/重建检测环境的实现缺陷，以本轮 Tab 遍历实测为准。*

**i) 触控目标尺寸抽样** — ⚠️ 部分不达标（P2）。390px 视口实测（三引擎一致）：
- `.tabs button`：Supply 59×49 ✅、Demand 70×49 ✅，但 **「All」仅 25×49px（宽 <44）**；
- `.pin`（地图标记）：22×22px，视觉锚点本身 <44px，但其 `<b>` 标签承载可读文本（约 96×24px 级），且 pin 主要在桌面 precision 指针场景使用；
- footer 链接：高 23–30px（如 BD@tokenocean.net 24px、Data use 23px、Token Factory 24px），**宽通常 ≥90px 但高不足 44px**；
- `.more`（正文内联链接）高约 23–26px。
以上属触控热区偏小问题，非功能性缺陷。

## 四、分级问题清单

**P0（阻断上线）**：无。

**P1（建议尽快修复）**：无（初轮两项疑点——汉堡菜单导航失效、inert 焦点逃逸——经专项复核均为测试脚本缺陷，站点行为正确，详见第三节 c/h 备注）。

**P2（优化建议）**：
1. **触控热区偏小**：footer 链接（高 23–30px）、`.tabs button`「All」（宽 25px）、`.pin`（22×22px）低于 44×44px 指南。建议：footer 链接移动端加 padding 使热区 ≥44px 高；`.tabs button` 加水平 padding；`.pin` 扩大点击热区（伪元素扩展或 min touch target）。复现条件：任意移动视口（390×844 实测数据）+ 三引擎一致。证据：第三节 i 的具体数值。
2. **mask-image 无 -webkit- 前缀兜底**：style.css L70/L149/L376 仅标准属性。本次 WebKit 27.2（对应 Safari 18.x 级能力）实测已支持；但 iOS Safari 15.4 之前的旧设备将失去 `.models .object` 的径向渐隐效果（图形边缘生硬，非不可用）。建议为三处 mask-image 补 `-webkit-mask-image` 前缀，成本极低。
3. **Firefox 本机内容沙箱崩溃为环境事项**：`MOZ_DISABLE_CONTENT_SANDBOX=1` 绕过后站点全程无异常；普通用户桌面 Firefox 无此沙箱限制，预计无影响，建议发布后在真实 Firefox 常规环境抽查一次即可。

## 五、实测维度结论

**可上线。**

- 180 次引擎×视口×路由组合导航零渲染错误、零横向溢出，844×390 横屏、320px 极小屏、平板 #wall 布局全部完好；
- 交互冒烟 8/8 通过（Chromium+WebKit 双引擎：产品下拉→explorer 层切换、market 筛选→Clear filters、brief 表单→Review draft→下载 TokenOcean-contact.txt 186B、wall 轮播 10s 自动翻页+Next）；
- WebKit 前缀担忧（mask-image）与 inert 无障碍隔离实测均无问题；
- 仅存 P2 级触控热区与前缀兜底优化，不构成上线阻断。

---
*原始数据与截图（含 210 张视口截图）：`/tmp/tokentest/`（matrix/points/smoke/recheck 脚本 + results/*.json）。本报告由 Playwright 1.66.0 自动化实测产出，未修改部署包任何文件。*
