# Token Ocean 国际门户

- 版本：v3.1.0（2026-12-16 打包，2026-12-17 整理）
- 目标站点：<https://tokenocean.net/>
- 形态：纯静态前端，可独立部署。线上服务器无需 Node.js、Python、数据库或邮件服务。

## 目录结构

| 路径 | 说明 | 是否对外部署 |
|------|------|:---:|
| `public/` | 站点全部静态文件（入口 `index.html`，内容数据在 `content.js`） | ✅ 仅此目录 |
| `docs/` | 交付计划（`plan.md`）、DevOps 分离架构、AI Agent 平台方案 | ❌ 内部文档 |
| `review/` | 2026-12-17 评审报告与方案提案（内部留档） | ❌ 内部文档 |

## 生产部署

1. 将 `public/` 内的文件（含 `art/` 子目录）按原层级上传到站点根目录，根目录下直接可见 `index.html`。
2. 使用 HTTPS 提供访问。各页面为 `#` 路由（如 `/#factory`、`/#market`、`/#contact`），无需额外的单页路由重写。
3. 保留现有 `https://gateway.tokenocean.net/` 登录系统与域名配置；本包不含网关后台、凭据或登录数据库。
4. 交接文档（`docs/`、`review/` 及本 README）不要放入对外目录。

### Cloudflare Pages 部署

亦可通过 GitHub → Cloudflare Pages 发布（发布目录为 `public/`）：

1. 项目设置：Framework preset 选 **None**；Build command 留空；Build output directory 填 `public`。
2. 安全响应头（CSP 四件套及图片缓存）来自 `public/_headers`，Pages 部署时自动下发；`nginx.conf.example` 保留给自建 nginx 场景，两者内容保持一致。
3. 旧站 URL 兼容：`public/404.html` 作为所有未匹配路径的 404 页（Pages 自动兜底；nginx 走 `error_page 404`），`public/_redirects` 将旧站路径（如 `/gateway`、`/agents/*`、`/idc/*`）301 到首页对应区块。
4. 自定义域名 `tokenocean.net` 在 Pages 项目 Dashboard 的 Custom domains 中绑定（Pages 自带 HTTPS）。

## 本地验收

```bash
python3 -m http.server 8080 --bind 127.0.0.1 --directory public
# 浏览器打开 http://127.0.0.1:8080/
```

## 关键约定

- **商务邮箱**：`BD@tokenocean.net`。页脚、Contact Us、合作、报价、试点及供需申请共用此地址；地址在 `public/index.html` 的 `bd-address` 元素，显示文字与 mailto 收件人应保持一致。
- **发送机制**：表单填写后经 Review draft → Open email app，由访客在自己的邮件应用确认发送。无 SMTP 密码、服务端发信、CRM 或自动发布接口；邮箱与 DNS 由现有系统管理，本包不变更。
- **内容边界**：Market Connect 的 12 条为匿名示例，页面已注明，勿当作已签约项目。内容数据在 `public/content.js`；正式对外前审核 Insights Lab 文案、引用与授权。请勿将真实联系人、底价、精确机房地址等私密字段写入静态文件——静态站内内容均可被访问。将来接入真实数据时，服务端只下发审核过的公开字段，并同步更新示例声明与数据说明。
- **二维码**：大会二维码指向 `https://tokenocean.net/#post`。先部署到测试域名时，扫码仍会访问正式域名。

## 切换与回退

切换前先备份原站文件与服务器配置，在独立测试地址或新版本目录验收，逐项检查：

- [ ] 首页和手机菜单正常，四类产品可展开及进入详情页
- [ ] `/#global` 可选区域，`/#market` 可按区域和供需类型筛选
- [ ] `/#wall` 能轮播；正式域名切换后扫码可进入 `/#post`
- [ ] `/#insights`、`/#library`、`/#partners`、`/#company`、`/#contact` 可直接打开
- [ ] 页脚与表单邮箱为 `BD@tokenocean.net`，用已授权测试账户确认邮件实际送达
- [ ] Token Console 继续打开既有网关；主站原 URL 沿用原站重定向规则

服务器需正确提供 HTML、JS、CSS、PNG、WebP、SVG；切换后刷新 CDN 及浏览器缓存，确保 `index.html` 与脚本版本一致。

**回退**：切回原站目录或原上游，再刷新首页及静态资源缓存即可。

## 相关文档

- 交付计划与验收标准：`docs/plan.md`
- DevOps 分离架构：`docs/devops-separation-architecture.md`
- AI Agent 平台方案：`docs/aiagent-platform.md`
- 评审报告索引：`review/00-consolidated-review.md`
