# ISR + 发布 webhook 按需再生

内容发布后需秒级生效，同时保持静态页性能。决定采用 Next.js ISR（增量静态再生）+ Strapi 发布 webhook 触发单页按需再生（revalidateTag/revalidatePath）。草稿预览走 Next.js Draft Mode，绕过缓存读取草稿数据。

## Considered Options

- **SSR（slhy-website-cn 现状）**：每个请求回源 CMS，国内自托管环境下数据库压力大、失去 CDN 静态缓存优势，弃。
- **SSG 全量重建**：发布到生效为分钟级，不满足「秒级」目标，弃。
