# 单一 Page 集合 + Dynamic Zone 拼页

12 个页面结构各异且运营需要增减区块、调整顺序，若每页建一个 Single Type（slhy-cms 即此方案）则每加一页要改代码。决定采用 Strapi 单一 Page 集合 + Dynamic Zone：每页是一条 Page 记录，区块序列在后台拖拽拼装；导航从 Page 集合派生，并为每页提供 CTA 配置字段。

## Consequences

- 区块序列的合法性由前端渲染层兜底：未知区块类型静默跳过，不得白屏。
- 页面 URL 与 Page 记录的映射是全站契约，301 迁移表以此为准。
