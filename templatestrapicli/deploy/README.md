# 部署 runbook：华为云 ECS 单机 Docker Compose（10 号工单）

> spec 部署段 06 号默认方案先行：本文所有 TODO 参数与后端确认答案到位后的修订
> 一一对应（见「06 号待确认项对照」）。运行时验证（compose up、curl 301 比对、
> webhook 真投递、备份实跑）在部署日执行；本机开发期以
> `web/tests/deploy-config.test.ts` 静态断言覆盖配置形态。

## 1. 拓扑

```
公网 80/443 ──▶ nginx（唯一入口）
                 ├─ 主域 443：301 map（13+4 条）→ /uploads 反代 strapi → 其余 proxy next:3000
                 ├─ www 443：301 → 裸域
                 └─ admin 子域 443：proxy strapi:1337（面板/API/uploads 公网可达）
容器网（安全组不开）：
  next:3000   ← strapi webhook（NEXT_URL=http://next:3000，网内直达）
  strapi:1337（仅 expose，无宿主端口）
  mysql:3306（仅容器网；healthcheck）
named volumes：next_cache（/app/.next/cache）/ mysql_data / strapi_uploads / strapi_node_modules
```

关键口径（决策记录见工单 10 完成备注）：

- **镜像先行，无构建死锁**：sitemap 取数对网络异常容错为空集（10 号复审采 (b)，
  `web/src/lib/strapi.ts` 的 `fetchSitemapList`），**web 镜像构建不要求 Strapi 可达**
  ——构建期 sitemap 可为空集，运行期首请求/发布 revalidate 自愈。首布顺序 =
  构建镜像 → 起 mysql/strapi → 起全套（见 §3）。
- **STRAPI_URL = `https://<ADMIN_DOMAIN>`**：SSR 取数与 og:image 绝对 URL 同走一个
  公网反代地址——容器网 fetch 经 nginx 回环进 strapi，社交爬虫抓 og:image 公网可达。
  build 期唯一固化的取数产物是 sitemap/robots（页面路由因 draftMode 全部请求期
  渲染，实测 `next build` 对 Strapi 不可达零依赖）；Strapi 不可达时构建出的空
  sitemap 由 §3 步骤 12 的一次 revalidate 治愈，无需重建镜像。
- **strapi/ 随本仓分发**：代码由部署机 rsync 到 ECS 对应目录，Dockerfile 为
  entrypoint 模式（代码 volume 挂 /srv/app、依赖装在 node_modules 卷内）。

## 2. 06 号待确认项对照（确认后修订）

| 待确认项 | 本文默认 | 修订位置 |
|---|---|---|
| 域名与 admin 子域 | `example.com` / `admin.example.com`（占位） | `.env` 的 `SITE_DOMAIN`/`ADMIN_DOMAIN` 及 URL 组 |
| 证书来源与路径 | ACME/购买证书放 `deploy/certs/`，路径 `/etc/nginx/certs/*.pem`（占位） | `.env` 的 `SSL_CERTIFICATE*`；www 301 需证书含 www SAN |
| OBS 桶与区域 | `TODO-obs-bucket-name` / 华北-北京四（占位） | `.env` 的 `OBS_*` |
| ECS 规格 | 2C4G（spec 默认） | 无配置项；容量不足时升配 |
| 并行验证子域 | `new.example.com` 等（切域 runbook 届时落定） | 验证期临时把 `SITE_URL`/DNS 指到子域 |

## 3. 首次部署步骤（ECS，镜像先行）

1. **主机准备**：安装 Docker Engine + Compose v2、`obsutil`（华为云官方下载，
   放 PATH）；数据盘挂 `/data`（备份产物目录）。
2. **安全组**：只开 `80/443/SSH`。1337/3306 不开——strapi/mysql 仅容器网
   （`docker-compose.yml` 中二者无 `ports` 宿主映射）。
3. **DNS**：`SITE_DOMAIN`、`www`、`ADMIN_DOMAIN` 三条 A 记录指向 ECS 公网 IP。
4. **证书**：签发覆盖「裸域 + www + admin 子域」的证书（通配符或 SAN），放
   `deploy/certs/`，文件名与 `.env` 的 `SSL_CERTIFICATE*` 一致。续期（ACME）：
   `certbot renew --webroot -w deploy/certbot-www`（挑战文件由 80 端口
   `/.well-known/acme-challenge/` 直通规则喂给 nginx）+ `docker compose exec nginx
   nginx -s reload`；可挂 cron 每月执行。
5. **配置**：`cd deploy && cp .env.example .env`，替换全部 TODO（三 token 各生成
   独立强随机值；Strapi secrets 用 `openssl rand -base64 32`；APP_KEYS 逗号分隔 4 个）。
   完成后自检：`grep -c TODO deploy/.env` **必须输出 0**。
6. **strapi 只读预览 token**：Strapi 首次启动建管理员后，Settings → API Tokens 建
   `preview-reader`（只读），值填入 `.env` 的 `STRAPI_PREVIEW_TOKEN`，重启 strapi。
7. **代码同步**（rsync 到 ECS 同级目录；**必须排除密钥与本地状态**）：
   ```bash
   # 单仓全量（web/ strapi/ content-seed/ deploy/）；
   # strapi/.env（dev secrets/sqlite 路径）与 token 文件绝不进生产
   rsync -av --exclude node_modules --exclude .next --exclude .env.local \
            --exclude strapi/dist --exclude strapi/.tmp \
            --exclude strapi/.env --exclude 'strapi/.env.*' \
            --exclude strapi/.seed-token --exclude strapi/.preview-token \
            <repo>/  ecs:/opt/template-cms/
   ```
8. **web 镜像先行构建**（构建机或 CI，ECS 不构建；**此刻无需任何服务可达**——
   sitemap 取数网络异常容错为空集，见 §1）：
   ```bash
   docker compose build next          # build args 由 deploy/.env 注入
   docker tag template-web:ecs <swr-repo>/template-web:<tag> && docker push ...
   ```
9. **ECS 起 mysql 与 strapi**（web 之前）：
   ```bash
   cd deploy
   docker compose up -d mysql
   docker compose run --rm strapi npm ci --include=dev   # 装进 node_modules 卷
   docker compose run --rm strapi npm run build           # 生成 dist/（admin 静态资源）
   docker compose up -d strapi
   # 至此 admin 子域可达：浏览器打开 https://<ADMIN_DOMAIN>/admin 建管理员；
   # bootstrap 自动创建 next-revalidate webhook（见步骤 11）
   ```
10. **ECS 拉镜像起全套**（本地名镜像 template-web:ecs 无 registry 前缀，
    `compose pull` 对它必然失败——用 SWR 全名拉取后打本地 tag，或直接 load tar）：
    ```bash
    # 方式 A：SWR 拉取（构建机已 docker push <swr-repo>/template-web:<tag>）
    docker pull <swr-repo>/template-web:<tag> \
      && docker tag <swr-repo>/template-web:<tag> template-web:ecs
    # 方式 B：传输 tar 包
    docker load -i template-web-ecs.tar
    docker compose up -d                    # compose 启动序保证 nginx 在 next/strapi 后
    ```
11. **webhook**（bootstrap 已自动创建，URL=`NEXT_URL/api/revalidate`、Bearer=
    `WEBHOOK_TOKEN`、事件含 publish/unpublish/delete/**update/create**/media.*）。
    部署日核对即可：Settings → Webhooks → next-revalidate。事件口径（10 号复审）：
    news-item 无草稿态（保存/新建即生效），其 `entry.update/create` 由 web 侧按
    payload.uid 执行失效；page/landing-page 的草稿保存仍被跳过（防编辑器双触发）。
12. **内容导入后手动再生**（transfer 不触发 webhook）：seed/transfer 导入完成后，
    容器网内手动失效一次，避免 named volume 里 build 期的空集/旧集继续命中：
    ```bash
    docker compose exec strapi \
      wget -qO- --header="Authorization: Bearer <WEBHOOK_TOKEN 值>" \
      --post-data='' http://next:3000/api/revalidate
    ```
13. **备份**：`sudo cp backup/backup.cron /etc/cron.d/template-cms-backup`；
    先手动 `bash backup/backup.sh --dry-run` 验证产物，再去掉 `--dry-run` 验证 OBS 投递。
14. **镜像说明**：`nginx:1.27-alpine` / `mysql:8.4` / `alpine:3.20` 默认拉 Docker Hub，
    ECS 拉取超时则先 `docker save | ssh docker load` 或转推 SWR 后改 compose `image:`；
    web/strapi 镜像已固定 `:ecs` 本地名，可在本地构建后直接传输。

## 4. 发版流程

**web（改前台代码）**：构建机 `docker compose build next` → 传镜像/推 SWR → ECS
`docker compose up -d next && docker compose restart nginx`（next 容器重建换 IP 后
nginx 缓存的旧 upstream 解析会偶发 502，restart 刷新； ISR 缓存在 next_cache 卷
不动）。

**strapi（strapi/ 有提交）**：rsync 本仓到 ECS（排除项同步骤 7）→
`docker compose run --rm strapi npm ci --include=dev && docker compose run --rm
strapi npm run build` → `docker compose restart strapi`（entrypoint 模式先例）。

## 5. 验收六条的部署日运行时验证

| # | 验收 | 静态断言（本机） | 部署日实测 |
|---|---|---|---|
| 1 | compose up 一键起、首页可访问 | `docker compose config` 解析通过 | `docker compose up -d` 后 curl `https://<主域>/` 200 |
| 2 | 301 13+4 条逐一生效 | vitest 断言 map 逐条 + 兜底规则 | `curl -sI`（或并行验证期逐页比对）确认每条 301 Location 与 url-plan.md §3 一致 |
| 3 | 1337 公网不可达 | vitest 断言 strapi 无 `ports` | 公网 `curl http://<IP>:1337` 超时；容器网 `docker compose exec next wget -qO- http://strapi:1337` 通 |
| 4 | webhook 网内直达带 Bearer | vitest 断言 `NEXT_URL=http://next:3000` 与 token 单源 | admin 发布一页，next 日志见 POST /api/revalidate 200；错 Bearer 401；**news-item 保存一条 → 首页新闻区分钟级更新**（复审口径） |
| 5 | 备份产出+推 OBS | `bash -n` + vitest 结构断言 | `bash backup/backup.sh --dry-run` 产 `.sql.gz`+`tar.gz`；实跑后 OBS 控制台见对象 |
| 6 | 三 volume 重建不丢 | vitest 断言三 named volume 与挂点 | `docker compose down && up -d` 后：ISR 页面仍 HIT、媒体可访问、库数据在 |

部署日断言补充（复审追加）：

- `grep -c TODO deploy/.env` 输出 **0**（全部占位已替换）。
- `docker compose exec strapi printenv DATABASE_HOST` 输出 **mysql**（env 链路正确，
  防止误连宿主/旧库）。
- 容器内经公网域名回环可达（EIP hairpin；og:image 与 SSR 取数依赖）：
  `docker compose exec next wget -qO- --no-check-certificate https://<ADMIN_DOMAIN>/admin | head -c 64`
  （若 ECS hairpin 不通，属网络拓扑问题需在安全组/DNS 层解决，勿改 STRAPI_URL）。

## 6. 运维备忘

- **日志**：`docker compose logs -f nginx next strapi mysql`；备份日志
  `/var/log/template-cms-backup.log`。
- **恢复演练**：`gunzip < <dump>.sql.gz | docker compose exec -T mysql sh -c
  'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" <库名>'`；uploads 用 `docker run --rm -v
  <restore.tar.gz> 解包回 strapi_uploads 卷`（切域前演练一次）。
- **uploads volume 首挂遮蔽**：strapi_uploads named volume 首次挂载会把镜像/宿主
  `strapi/public/uploads` 下已有文件复制进卷，**此后宿主侧该目录的变更被卷遮蔽**
  ——媒体一律走生产后台上传或 transfer 导入，不要 rsync 覆盖 public/uploads。
- **匿名草稿可读收紧评估**（07 号注记遗留）：当前 `status=draft` 匿名可读依赖
  preview token 之外的第二道闸（PREVIEW_SECRET），如后端要求收紧 Strapi 权限，
  在 Settings → Roles → Public 关闭 draft 读，回填工单 07 备注。
- **`__prerender_bypass` SameSite=Lax**：admin 与 web 同 eTLD+1 子域（同站），预览
  cookie 可带（07 号注记）——不要把 ADMIN_DOMAIN 放到跨站域。
- **切域**：本 runbook 不含切域操作（spec Out of Scope），切域日另用 wizard 技能。
