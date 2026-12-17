# 华为云自托管 Docker Compose + OBS，并行验证后切主域

站点面向国内访问者，Vercel 等海外托管在国内访问不可靠且存在数据出境合规问题。决定采用华为云自托管：ECS 上以 Docker Compose 编排（Next.js + Strapi + MySQL + 反向代理），媒体文件存华为云 OBS。现网 URL 带 .html 后缀且已被收录，新站采用干净 URL 并全量 301。上线流程为先在临时域名并行验证（逐页比对内容与 SEO），通过后切主域，SEO 资产（title / OG / JSON-LD / sitemap）零损失迁移。

## Consequences

- ISR 缓存层（Next.js 数据缓存）必须能在容器内正常持久化，部署拓扑设计时需验证。
- 切主域当日的 DNS、证书、OBS 配置属于人工操作，须有操作向导文档。
