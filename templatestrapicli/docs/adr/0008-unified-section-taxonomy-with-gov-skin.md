# 统一区块分类法：8 内容区块 + 2 全局件 + 5 元素，站间差异收口在皮肤

主站（15 种观测形态）与子站（10 种）归纳后不建两套平行组件，采用全站统一分类法：Dynamic Zone 内 **8 种内容区块**（hero / cardGrid / processFlow / splitMedia / contentGrid / signalBand / ctaBand / statStrip），导航与页脚为**全局件**（site-config 单例，不进 Zone）；元素收敛为 **5 种**（Card / SectionHead / Action / MediaPanel / List）。子站差异（宋体字系、藏青金配色、米黄合规卡、红头列表、中文数字序号）全部收口在 skin=gov 皮肤与元素皮肤变体，不设子站专属区块。白皮书等专题页走独立 landing-page 内容类型，复用全站元素。依据：原项目 v0.3 全量区块盘点。

## Considered Options

- **两套平行**（主站 10 + 子站 8 各自演进）：双份组件维护与双份运营心智，弃。
- **激进 5 内容区块**（一个 cardGrid 以布局×主题×字段开关吞并流程/信号条/数据条）：变体组合爆炸，运营在后台难以理解，弃。

## Consequences

- 主站 modal+dialog 咨询弹窗为死代码，确认删除；表单 URL 住全局配置（一处改全站生效），区块只存按钮文案（执行 ADR-0007）。
- steps 中文数字序号、◆ 列表前缀等由前端按皮肤渲染，CMS 不入库序号文字。
- 子站页脚法定免责声明为页面级 disclaimer 字段，挂在 Page 记录上。
