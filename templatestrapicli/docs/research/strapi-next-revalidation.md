# 调研：Strapi 5 → Next.js 按需再生（Revalidation）完整链路

> 对应工单：`.scratch/cms-migration/issues/05-revalidation-pipeline.md`
> 关联决策：ADR-0003（ISR + 发布 webhook 按需再生）、ADR-0006（华为云 ECS Docker Compose 自托管）
> 调研日期：2026-09-15。所有结论仅采信一手来源：Strapi 官方文档、Next.js 官方文档（nextjs.org，当前站点版本 16.3.5）、vercel/next.js 官方 GitHub 仓库（示例与讨论）、Docker 官方文档。每条结论后附引用链接。

## 结论速览

| 子问题 | 一句话结论 |
| --- | --- |
| ① Strapi 事件能力 | 用 admin 界面配置 webhook 订阅 `entry.publish` 等事件即可拿到含 `model`/`uid`/`documentId` 的全量 populate payload；lifecycle hook（`lifecycles.js` / `strapi.db.lifecycles.subscribe`）适合需要自定义 payload 或改写数据的场景，且注意 v5 的数据库 lifecycle **没有** publish 事件 |
| ② 自托管按需再生 | 在 Route Handler（如 `app/api/revalidate/route.ts`）里调 `revalidatePath` / `revalidateTag`，二者都标记失效、真正再生发生在下次请求；Next 15 起 `fetch` 默认不缓存，必须显式 `force-cache` + `next.tags` 才有可失效的数据缓存 |
| ③ Draft Mode 集成 | Strapi 5 内置 Preview 功能（`config/admin.ts` 的 `preview.config.handler`）生成 `{CLIENT_URL}/api/preview?secret&url&status`，Next 用 `/api/preview` Route Handler 校验 secret 后 `draftMode().enable()`，数据层按 `isEnabled` 改带 `status=draft` + Bearer token 请求 Strapi |
| ④ Compose 拓扑与安全 | Next 与 Strapi 同处一个 Compose bridge 网络用服务名互访，`/api/revalidate` 只在容器网内监听 + `Authorization: Bearer` 校验双重防护，ISR 磁盘缓存默认在容器内 `.next/cache`、跨容器重建需挂 volume |

---

## 1. Strapi 5 的 webhook 与 lifecycle 事件能力

### 1.1 可用事件与 payload 结构（webhook）

Strapi webhook 可订阅的事件（[官方 Webhooks 文档](https://docs.strapi.io/cms/backend-customization/webhooks)）：

| 事件 | 触发时机 |
| --- | --- |
| `entry.create` / `entry.update` / `entry.delete` | 内容条目创建 / 更新 / 删除 |
| `entry.publish` / `entry.unpublish` | 条目发布 / 取消发布（**仅当该 content-type 启用了 Draft & Publish**） |
| `entry.draft-discard` | 丢弃草稿（此事件不出现在 admin 界面的 Webhooks 表单里，只能编程式订阅） |
| `media.create` / `media.update` / `media.delete` | 媒体文件上传 / 替换或改元数据 / 删除 |
| `review-workflows.updateEntryStage` / `releases.publish` | 付费版功能（Enterprise / Growth 计划） |

`entry.publish` 的 payload 结构（官方示例，节选）：

```json
{
  "event": "entry.publish",
  "createdAt": "2026-09-09T08:49:28.619Z",
  "model": "address",
  "uid": "api::address.address",
  "entry": {
    "id": 2,
    "documentId": "w7vfs319acmaxnurjk5vaaza",
    "city": "Paris 1er",
    "publishedAt": "2026-09-09T08:49:28.607Z",
    "openingHours": [ /* repeatable 组件，按存储顺序 */ ],
    "blocks": [ /* dynamic zone，每项带 __component */ ]
  }
}
```

关键事实（均出自 [Webhooks 文档](https://docs.strapi.io/cms/backend-customization/webhooks)）：

- **payload 自动全量 populate**：除 `entry.delete` / `entry.unpublish` 外，发送前会重读条目，「contains the whole entry, with all its relations, media, components, and dynamic zones populated」。populate 不可配置（v4 的 `webhooks.populateRelations` 选项在 v5 已移除）。对本项目的 dynamic zones（ADR-0002）正好够用。
- **`documentId` 标识文档、`id` 标识版本**：草稿与已发布版本共享 `documentId`、`id` 不同。再生 tag 应基于 `documentId`（稳定）。
- **事件头**：每个请求带 `X-Strapi-Event` 头（值为事件名），Next 侧可按它分发而不用解析 body。
- **发布会连发两个事件**：「Publishing an entry saves its draft first, so `entry.update` is sent just before `entry.publish`」——Next 的 handler 必须按 `X-Strapi-Event` 过滤，不能对所有事件盲目 revalidate，否则一次发布触发两次再生。
- **User content-type 不走 webhook**（隐私保护），需要时用 lifecycle hook 自行发请求。
- **鉴权**：admin 界面建的 webhook 可逐个设 header；更推荐在 `config/server.js` 配 `webhooks.defaultHeaders` 全局注入（如 `Authorization: Bearer ${process.env.WEBHOOK_TOKEN}`），文档同时建议对 payload 做 HMAC 签名 + 时间戳防重放。

### 1.2 webhook 管理界面 vs lifecycle hook 的适用场景

**admin 界面 webhook（推荐默认）**：在 admin 面板 Settings 的 Webhooks 表单里配 URL + 勾选事件 + 自定义 header（文档提到「Using the Admin panel you would have to do it for every webhook」；且 `entry.draft-discard`「is not listed in the Webhooks form of the admin panel」反证了表单的存在，[Webhooks 文档](https://docs.strapi.io/cms/backend-customization/webhooks)）。适合「内容发布 → 通知 Next 再生」这种标准通知场景：零代码、payload 开箱即用、按环境（每个 Strapi 实例）独立配置。

**lifecycle hook（两种注册方式，[Models 文档 · Lifecycle hooks](https://docs.strapi.io/cms/backend-customization/models)）**：

```js
// 声明式：./src/api/[api]/content-types/[type]/lifecycles.js
module.exports = {
  afterUpdate(event) {
    const { result, params } = event; // result 仅 afterXXX 事件有
  },
};

// 编程式：./src/index.js 的 bootstrap 里全局订阅
module.exports = {
  async bootstrap({ strapi }) {
    strapi.db.lifecycles.subscribe((event) => {
      if (event.action === 'afterCreate') { /* ... */ }
    });
  },
};
```

可用事件为 `beforeCreate/afterCreate/beforeUpdate/afterUpdate/beforeDelete/afterDelete`（含 `*Many` 变体）与 `beforeFindOne/afterFindOne/beforeFindMany/afterFindMany` 等。适用场景（文档原话的推论）：需要**自定义 payload 结构**（「If you need a payload with a different content or structure, send the request yourself from a lifecycle hook」）、需要**改写/校验数据**（`event.params.data` 可修改）、监听 **User content-type**、或要订阅界面表单里没有的事件。

**v5 关键陷阱**：数据库 lifecycle **没有** `beforePublish/afterPublish`。发布在数据库层是「新建 published 版本 + 删除旧版本」，即 `publish()` 触发的是 `before/after Create` 与 `before/after Delete`，unpublish 触发 `Delete`（[v4→v5 破坏性变更：Database lifecycle hooks are triggered differently with the Document Service API methods](https://docs.strapi.io/cms/migration/v4-to-v5/breaking-changes/lifecycle-hooks-document-service)）。因此**「发布感知」必须用 webhook 的 `entry.publish`**，lifecycle 只适合做数据加工类钩子。

> 本项目结论：admin 界面配一条 webhook（`entry.publish` / `entry.unpublish` / `entry.delete` + `media.create` / `media.update` / `media.delete`）→ Next `/api/revalidate`，lifecycle hook 不参与发布链路。

---

## 2. 自托管 Next.js 触发 ISR 按需再生

### 2.1 调用位置与语义：revalidatePath / revalidateTag

两个函数**只能在 Server Function（Server Action）和 Route Handler 中调用**，不能在客户端组件或 Proxy（旧版 middleware）中调用（[revalidatePath API](https://nextjs.org/docs/app/api-reference/functions/revalidatePath)、[revalidateTag API](https://nextjs.org/docs/app/api-reference/functions/revalidateTag)）。Strapi webhook 是外部 HTTP POST，因此正确落点是 **Route Handler**：

```ts
// app/api/revalidate/route.ts —— 官方 Route Handler 示例骨架（官方为 GET；Strapi webhook
// 通过 POST 投递（"typically POST requests"，Webhooks 文档），故此处改为导出 POST）
import { revalidatePath } from 'next/cache'
import type { NextRequest } from 'next/server'

export async function POST(request: NextRequest) {
  const path = request.nextUrl.searchParams.get('path')
  if (path) {
    revalidatePath(path)
    return Response.json({ revalidated: true, now: Date.now() })
  }
  return Response.json({ revalidated: false, message: 'Missing path to revalidate' })
}
```

语义要点：

- **两者都是惰性失效**：「`revalidatePath` invalidates the cache entries but regeneration happens on the next request」（[ISR 指南](https://nextjs.org/docs/app/guides/incremental-static-regeneration)）。webhook 到达 ≠ 页面已更新；下一个访客请求才触发重渲染并写回缓存。
- **`revalidatePath(path, type?)`**：`type` 为 `'page' | 'layout'`；`path` 含动态段（如 `/[slug]`）时 `type` 必填；`revalidatePath('/', 'layout')` 可作全站兜底失效（[revalidatePath API](https://nextjs.org/docs/app/api-reference/functions/revalidatePath)）。
- **`revalidateTag(tag)` 作用于数据缓存**：先在取数处打标（`fetch(url, { next: { tags: ['strapi'] } })`），revalidate 失效所有用到该 tag 的页面数据（[revalidateTag API](https://nextjs.org/docs/app/api-reference/functions/revalidateTag)）。
- **`revalidatePath` 本质是 tag 的封装**：「`revalidatePath` is a convenience layer on top of cache tags」（[Self-hosting 指南](https://nextjs.org/docs/app/guides/self-hosting)）。单页集合型站点（ADR-0002/0005）推荐 tag 为主（如 `strapi` 一个全局 tag 即可）、`revalidatePath` 为辅。
- **重写（rewrites）注意**：传 destination 路径而非浏览器地址栏的 source 路径；本项目旧 URL 带 `.html` 全量 301（ADR-0006），新站内部是干净 URL，revalidate 用新站路径。
- **多实例注意**：「On-demand revalidation only invalidates the instance that receives the call」——单容器部署无此问题；将来横向扩容需自定义 cacheHandler（[ISR 指南 Caveats](https://nextjs.org/docs/app/guides/incremental-static-regeneration)）。
- 验证手段：响应头 `x-nextjs-cache`，取值 `HIT/STALE/MISS/REVALIDATED`；本地 `NEXT_PRIVATE_DEBUG_CACHE=1` 打印缓存命中日志。

### 2.2 Next.js 14 → 15 的差异与注意点（本项目选型直接相关）

| 行为 | Next 14 | Next 15 | 来源 |
| --- | --- | --- | --- |
| `fetch` 缓存 | 默认缓存 | **默认不缓存**；需显式 `cache: 'force-cache'` 或段级 `export const fetchCache = 'default-cache'` | [v15 升级指南](https://nextjs.org/docs/app/guides/upgrading/version-15)、[Next 15 博客](https://nextjs.org/blog/next-15) |
| GET Route Handler | 默认缓存 | **默认不缓存**（`export const dynamic = 'force-static'` 可选回缓存） | 同上 |
| `draftMode` 等 Request API | 同步 | **async**，需 `await`（v15 兼容期可同步用，将弃用） | [v15 升级指南](https://nextjs.org/docs/app/guides/upgrading/version-15)、[draftMode API Version History](https://nextjs.org/docs/app/api-reference/functions/draft-mode) |
| Client Router Cache | 页面段默认复用 | 页面段不再复用（可用 `staleTimes` 选回） | [Next 15 博客](https://nextjs.org/blog/next-15) |

对 Strapi 集成的直接影响：**在 Next 15 上若不显式给 fetch 开缓存，数据缓存为空，`revalidateTag` 无物可失效**——取数层必须写成 `fetch(url, { cache: 'force-cache', next: { tags: ['strapi'] } })`（[Caching and Revalidating (Previous Model)](https://nextjs.org/docs/app/guides/caching-without-cache-components)）。GET handler 默认不缓存对 `/api/revalidate` 反而是利好（不会被意外缓存住）。GET route handler 缓存变化原文：「In Next 14, Route Handlers that used the GET HTTP method were cached by default … In Next.js 15, GET functions are not cached by default」。

> 前瞻（Next 16，当前 16.3.5）：`revalidateTag` 已改为双参 `revalidateTag(tag, profile)`，单参形式 deprecated；且官方明确「当失效来自外部（webhook 调 Route Handler）时用 `revalidateTag(tag, { expire: 0 })` 立即过期」（[revalidateTag API](https://nextjs.org/docs/app/api-reference/functions/revalidateTag)）。若未来升 16 需同步改签名。

### 2.3 `output: 'standalone'` 容器运行要点

- `next build` 产出 `.next/standalone`（内含精简 `server.js`，`node server.js` 启动），`public/` 与 `.next/static` **不会自动拷入**，需手动 `cp`（[output 配置](https://nextjs.org/docs/app/api-reference/config/next-config-js/output)）。
- 端口/监听地址用环境变量：`PORT=3000 HOSTNAME=0.0.0.0 node server.js`（同上）——容器内必须 `HOSTNAME=0.0.0.0` 否则同网络其他容器连不上。
- 官方 Docker 示例（[vercel/next.js · examples/with-docker/Dockerfile](https://github.com/vercel/next.js/blob/canary/examples/with-docker/Dockerfile)）三个与本工单直接相关的细节：
  1. `RUN mkdir .next && chown node:node .next`——注释写明「Set the correct permission for prerender cache」，即 ISR/预渲染缓存运行时写入 `.next`，容器内该目录必须存在且对运行用户可写；
  2. `COPY --from=builder /app/.next/standalone ./` 后运行时缓存落在本镜像的 `.next/cache`；
  3. 构建期 fetch 缓存默认不带入运行时（可选 `COPY --from=builder /app/.next/cache ./.next/cache`）。
- ISR 在 Docker 部署属官方支持项（[ISR 指南 Platform Support 表](https://nextjs.org/docs/app/guides/incremental-static-regeneration)）。

---

## 3. Strapi 草稿数据与 Next.js Draft Mode 集成

### 3.1 Strapi 侧：内置 Preview 功能（Free 计划可用）

Strapi 5 官方文档给出了与 Next.js Draft Mode 配套的完整方案（[Preview 功能文档](https://docs.strapi.io/cms/features/preview)）。`config/admin.ts`：

```ts
// 官方 Launchpad 示例（节选）
export default ({ env }) => {
  const clientUrl = env("CLIENT_URL");       // 前端站点 URL
  const previewSecret = env("PREVIEW_SECRET"); // 与 Next 共享的密钥
  return {
    preview: {
      enabled: true,
      config: {
        allowedOrigins: clientUrl,           // 允许 admin 面板 iframe 嵌入前端
        async handler(uid, { documentId, locale, status }) {
          const document = await strapi.documents(uid).findOne({ documentId });
          const pathname = getPreviewPathname(uid, { locale, document });
          if (!pathname) return null;        // 返回 null 则该类型不显示预览按钮
          const q = new URLSearchParams({ url: pathname, secret: previewSecret, status });
          return `${clientUrl}/api/preview?${q}`;
        },
      },
    },
  };
};
```

文档明确：「The `PREVIEW_SECRET` key is optional but required with Next.js draft mode」，且 editor 在 Content Manager 编辑页会出现「Open preview」按钮（Free 计划为全屏预览；并排 Live Preview 是付费功能）。若要在 admin 面板内嵌 iframe 预览，前端需自行设置 CSP `frame-ancestors`（同上文档第 5 步）。

### 3.2 Next 侧：`/api/preview` Route Handler + `draftMode`

Next.js 官方 Draft Mode 指南（[Draft Mode guide](https://nextjs.org/docs/app/guides/draft-mode)、[draftMode API](https://nextjs.org/docs/app/api-reference/functions/draft-mode)）的标准流程：

```ts
// app/api/preview/route.ts（Strapi 官方文档与 Next 官方指南的同构示例）
import { draftMode } from 'next/headers';
import { redirect } from 'next/navigation';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const secret = searchParams.get('secret');
  const url = searchParams.get('url');
  const status = searchParams.get('status');

  if (secret !== process.env.PREVIEW_SECRET) {
    return new Response('Invalid token', { status: 401 });
  }

  const draft = await draftMode();           // Next 15+：draftMode 是 async
  if (status === 'published') draft.disable();
  else draft.enable();                       // 设置 __prerender_bypass cookie

  redirect(url || '/');                      // Strapi 文档提醒勿直接信 searchParams（开放重定向）
}
```

关键机制：

- `draft.enable()` 设置名为 `__prerender_bypass` 的 cookie；带此 cookie 的请求**绕过所有缓存层**——fetch 缓存、`'use cache'`/`unstable_cache`、ISR 响应缓存，并返回 `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate`（[Draft Mode guide · What Draft Mode does](https://nextjs.org/docs/app/guides/draft-mode)、[Self-hosting · Automatic Caching](https://nextjs.org/docs/app/guides/self-hosting)）。预览请求永远新鲜。
- **cookie 值每次 `next build` 轮换**：「A new bypass cookie value will be generated each time you run `next build`」——每次发新镜像，旧的预览 cookie 自动失效，编辑需重新点 Preview，属预期行为（[draftMode API](https://nextjs.org/docs/app/api-reference/functions/draft-mode)）。
- `enable()/disable()` 只能在 Route Handler / Server Action 中调用；退出预览建议用 `POST`（Server Action 或 POST Route Handler），若用 GET 请用 `<form method="GET">` 而非 `<Link>`（Link 预取会提前清掉 cookie）。
- 非 HTTPS 环境注意：「To test Draft Mode locally over HTTP, your browser will need to allow third-party cookies」——**生产 preview 走 https 域名最稳**（Strapi admin 走 https、前端站点也走 https）。

### 3.3 数据层：`status=draft` + API token

Draft Mode 只负责「绕缓存」，**草稿数据要显式取**。Strapi REST API 用 `status` 参数区分版本，且查草稿需要鉴权（示例自带 `-H 'Authorization: Bearer <token>'`，[REST API: status](https://docs.strapi.io/cms/api/rest/status)）：

```ts
// Strapi 官方 Launchpad 示例的取数模式
import { draftMode } from 'next/headers';

export async function fetchContentType(contentType: string, params: Record<string, unknown> = {}) {
  const { isEnabled: isDraftMode } = await draftMode();
  const queryParams = { ...params, ...(isDraftMode ? { status: 'draft' } : {}) };
  const res = await fetch(`${process.env.STRAPI_URL}/${contentType}?${qs.stringify(queryParams)}`, {
    headers: isDraftMode ? { Authorization: `Bearer ${process.env.STRAPI_PREVIEW_TOKEN}` } : {},
    ...(isDraftMode ? {} : { cache: 'force-cache', next: { tags: ['strapi'] } }), // 见 §2.2
  });
  return res.json();
}
```

注意两点（由官方文档推出）：预览分支的 fetch **不要**带缓存选项（Draft Mode 下本就绕缓存）；正式分支才需要 `force-cache + tags`。`PREVIEW_SECRET` 只保护「谁能开启预览会话」；`STRAPI_PREVIEW_TOKEN`（Strapi 侧建只读 API token，权限见 [Preview 文档 Identity Card：Roles > Plugins - Users & Permissions 的 Read 权限](https://docs.strapi.io/cms/features/preview)）保护「谁能读草稿」。另注意 REST API 写请求默认 `status=published`（POST 即发布），预览 token 用只读可杜绝误发布（[REST API: status](https://docs.strapi.io/cms/api/rest/status)）。

---

## 4. Docker Compose 内网拓扑与安全边界

### 4.1 服务发现：默认网络 + 服务名

Docker Compose 默认为项目建一个 `<project>_default` bridge 网络，所有服务加入，且「Each service registers its name with an internal DNS server, so containers can reach each other using the service name directly」，服务间通信用 **CONTAINER_PORT**（host 端口映射仅供网络外部访问）；容器 IP 动态分配，必须用服务名而非 IP（[Networking in Compose](https://docs.docker.com/compose/how-tos/networking/)）。Next.js 官方 compose 示例同样用外部网络 + 容器名做主机名（[examples/with-docker-compose/compose.prod.yaml](https://github.com/vercel/next.js/tree/canary/examples/with-docker-compose)）。

本项目推荐拓扑（示意）：

```yaml
services:
  strapi:
    expose: ["1337"]          # 只在 Compose 网内可达，不 ports: 映射到宿主机
  next:
    environment:
      - STRAPI_URL=http://strapi:1337     # 服务名直连
      - HOSTNAME=0.0.0.0
    expose: ["3000"]
  nginx:                      # 唯一公网入口（Next 官方自托管文档建议前置反代）
    ports: ["80:80", "443:443"]
# 未显式声明 networks 时即默认网络；也可用 internal: true 的后端网 + 前端网分层
```

要点：

- **Strapi 的 1337 不发布宿主机端口**（`expose` 而非 `ports`），公网只经反代进 Next（80/443）。华为云 ECS 安全组只放行 80/443 即可形成双保险（安全组配置属平台操作，非文档来源，此处为通用实践建议）。Next 自托管文档亦建议：「it's recommended to use a reverse proxy (like nginx) in front of your Next.js server rather than exposing it directly to the internet」（[Self-hosting · Reverse Proxy](https://nextjs.org/docs/app/guides/self-hosting)）。
- 需要更强隔离时可拆双网络（frontend: nginx+next；backend: next+strapi+mysql），`internal: true` 让后端网完全无外连能力（[Networking in Compose · Internal networks](https://docs.docker.com/compose/how-tos/networking/)）。
- Strapi admin 面板若要公网访问编辑，可由 nginx 反代 `/admin` 到 strapi:1337——此时整链路 https，Draft Mode cookie 最稳。

### 4.2 webhook 回调 Next 的安全边界（防任意人调 revalidate）

`/api/revalidate` 是「删缓存」的开关，必须鉴权。官方给的三层做法：

1. **Bearer token**：Strapi 侧 `config/server.js` 配 `webhooks.defaultHeaders: { Authorization: \`Bearer ${process.env.WEBHOOK_TOKEN}\` }`，Next 侧 Route Handler 校验（[Strapi Webhooks · Webhook security](https://docs.strapi.io/cms/backend-customization/webhooks)）。文档原话：「If you are developing the webhook handler yourself you can now verify the token by reading the headers」。
2. **HMAC 签名 + 时间戳**（可选加固，防重放/防伪造内网请求）：官方同节给出 X-Webhook-Signature/X-Webhook-Timestamp 的实现指南。
3. **网络层**：webhook URL 填 `http://next:3000/api/revalidate`（服务名，容器网内直达，不经过公网）；即使误将 Next 3000 暴露，仍有 Bearer 校验兜底。「在 Route Handler 内先校验共享 secret 再执行动作」这一模式的官方范式见 [Draft Mode guide · Step 2](https://nextjs.org/docs/app/guides/draft-mode)。

`/api/preview` 的边界同理：`PREVIEW_SECRET` 校验失败返回 401（§3.2）。两个 secret 分开设置、均放 `.env`，不进镜像。

### 4.3 ISR 缓存在容器内的持久化

- 官方口径：ISR 与页面缓存用「the same Next.js server cache」，**默认存每个实例的本地磁盘**；「This works automatically for a single self-hosted `next start` instance with persistent local disk」（[Self-hosting · Caching and ISR](https://nextjs.org/docs/app/guides/self-hosting)）。即：容器不重建时一切自动工作；**容器重建（新镜像部署）缓存即丢**，之后首个访问触发按需再生（本项目站点小，代价可接受）。
- 要跨容器重建保留磁盘缓存：把 named volume 挂到 standalone 运行目录的 `.next/cache`（构建产物里 fetch 缓存位于 `/app/.next/cache`，见 [with-docker Dockerfile](https://github.com/vercel/next.js/blob/canary/examples/with-docker/Dockerfile) 的 `COPY … /app/.next/cache` 注释），并保持目录属主为运行用户（同 Dockerfile `chown node:node .next`）。
- 历史佐证：ISR 缓存「both in-memory and on disk」，Vercel 员工 leerob 在官方讨论中答复自托管持久化方案就是 self-hosting 文档的 custom cache handler（[vercel/next.js Discussion #30244](https://github.com/vercel/next.js/discussions/30244)）。
- 升级路径：将来多实例/跨容器共享缓存时，用 `cacheHandler`（默认内存缓存 50MB + 磁盘，`cacheMaxMemorySize: 0` 可关闭内存层）接 Redis/OBS 等外部存储（[Self-hosting · Configuring Caching](https://nextjs.org/docs/app/guides/self-hosting)），revalidateTag 通过自定义 handler 的 `revalidateTag`/`refreshTags` 协调多实例。
- 顺带：`__prerender_bypass` cookie 每次 build 轮换（§3.2），意味着「挂旧 volume + 新镜像」不会让旧 draft cookie 复活，无安全残留。

---

## 5. 推荐链路方案

**发布链路**采用「Strapi admin webhook（`entry.publish` / `entry.unpublish` / `entry.delete` 与 `media.*`）→ `config/server.js` 的 `defaultHeaders` 统一注入 `Authorization: Bearer` → 容器网内 POST `http://next:3000/api/revalidate` → Route Handler 校验 Bearer 后按 `X-Strapi-Event` 分发，执行 `revalidateTag('strapi')`（数据缓存）+ `revalidatePath('/', 'layout')`（单页站兜底）→ 下一个访客请求触发按需重渲染并写回 `.next/cache`」。取数层在 Next 15 上必须显式 `cache: 'force-cache', next: { tags: ['strapi'] }`，否则无缓存可失效。**预览链路**平行独立：Strapi Preview handler 生成 `/api/preview?secret&url&status` → 校验 `PREVIEW_SECRET` → `draftMode().enable()` → 页面按 `isEnabled` 以 `status=draft` + 只读 API token 直取草稿、全链路绕缓存。**拓扑**上 nginx 为唯一公网入口，Strapi 只在 Compose 内网暴露，`.next/cache` 按需挂 volume。

```
[编辑] --发布--> [Strapi 容器 :1337 内网]
                    │ ①webhook: entry.publish (POST, Bearer WEBHOOK_TOKEN)
                    ▼
              [Next 容器 :3000 内网] /api/revalidate
                    │ ②校验 Bearer → ③revalidateTag('strapi') + revalidatePath('/')
                    ▼
              ④下一访客请求 → 绕过期缓存 → GET http://strapi:1337/api/pages(...)（force-cache+tags）
                    ▼
              ⑤重渲染写回 .next/cache → 后续访客继续命中

[编辑] --Open preview--> [Strapi] 生成 {CLIENT_URL}/api/preview?secret&url&status=draft
                    ▼
              [Next] 校验 PREVIEW_SECRET → draftMode().enable() → redirect(url)
                    ▼
              页面检测 isEnabled → fetch status=draft（Bearer STRAPI_PREVIEW_TOKEN，绕缓存）

[公网访客] --80/443--> [nginx 反代] --> [Next :3000]   （Strapi/MySQL 不出内网）
```

### 引用来源一览

- Strapi 官方文档：[Webhooks](https://docs.strapi.io/cms/backend-customization/webhooks) · [Models/Lifecycle hooks](https://docs.strapi.io/cms/backend-customization/models) · [v4→v5 lifecycle 触发方式变更](https://docs.strapi.io/cms/migration/v4-to-v5/breaking-changes/lifecycle-hooks-document-service) · [Preview](https://docs.strapi.io/cms/features/preview) · [Draft & Publish](https://docs.strapi.io/cms/features/draft-and-publish) · [REST API: status](https://docs.strapi.io/cms/api/rest/status)
- Next.js 官方文档（站点版本 16.3.5）：[revalidatePath](https://nextjs.org/docs/app/api-reference/functions/revalidatePath) · [revalidateTag](https://nextjs.org/docs/app/api-reference/functions/revalidateTag) · [draftMode](https://nextjs.org/docs/app/api-reference/functions/draft-mode) · [Draft Mode guide](https://nextjs.org/docs/app/guides/draft-mode) · [ISR](https://nextjs.org/docs/app/guides/incremental-static-regeneration) · [Self-hosting](https://nextjs.org/docs/app/guides/self-hosting) · [Caching without Cache Components](https://nextjs.org/docs/app/guides/caching-without-cache-components) · [output: standalone](https://nextjs.org/docs/app/api-reference/config/next-config-js/output) · [Upgrade to v15](https://nextjs.org/docs/app/guides/upgrading/version-15) · [Next 15 发布博客](https://nextjs.org/blog/next-15)
- vercel/next.js 官方仓库：[examples/with-docker/Dockerfile](https://github.com/vercel/next.js/blob/canary/examples/with-docker/Dockerfile) · [examples/with-docker-compose](https://github.com/vercel/next.js/tree/canary/examples/with-docker-compose) · [Discussion #30244（ISR 缓存持久化）](https://github.com/vercel/next.js/discussions/30244)
- Docker 官方文档：[Networking in Compose](https://docs.docker.com/compose/how-tos/networking/)
