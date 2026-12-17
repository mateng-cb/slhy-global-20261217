Token Ocean 国际门户  |  v3.1.0  |  2026-12-16
部署交接说明

01  上线方式

目标站点为 https://tokenocean.net/ 。本包是静态前端，可独立部署。线上服务器无需安装 Node.js、Python、数据库或邮件服务。

首选方式
解压 ZIP，只将 public/ 内的文件和 art/ 目录按原层级上传到站点根目录。根目录下直接可见 index.html。用 HTTPS 提供访问。不要将交接文档、校验文件和服务器配置放入对外目录。
各页面使用 # 路由，例如 /#factory、/#market、/#contact，无需额外的单页路由重写。保留现有 https://gateway.tokenocean.net/ 登录系统和域名配置。

可选容器方式
在解压后的目录执行
  docker build -t tokenocean-portal:3.1.0 .
  docker run -d --name tokenocean-portal-310 -p 127.0.0.1:8080:8080 tokenocean-portal:3.1.0
用本机 http://127.0.0.1:8080/ 验收，再将原有 HTTPS 入口的门户流量转发至该服务。nginx.conf.example 是容器内站点配置示例。保留原站的证书和其他服务路由。

本地验收
可在解压目录执行 python3 -m http.server 8080 --bind 127.0.0.1 --directory public
浏览器打开 http://127.0.0.1:8080/ 。可选的本地验收与 Docker 两种方式请使用不同端口或分开运行。
macOS 可执行 shasum -a 256 -c SHA256SUMS.txt，Linux 可执行 sha256sum -c SHA256SUMS.txt。

02  联系与控制台

商务邮箱为 BD@tokenocean.net。页脚、Contact Us、合作、报价、试点及供需申请使用同一地址。地址在 public/index.html 的 bd-address 元素，显示文字与 mailto 收件人应一致。
填写资料后点击 Review draft，再点 Open email app，由访客在自己的邮件应用确认发送。长内容可能超过邮件链接长度，页面会提示先复制，再粘贴发送。也可以复制邮箱、复制正文或下载 TXT。
网站没有 SMTP 密码、服务端发信、CRM 或自动发布接口。邮箱创建、收信权限和转发由现有邮件系统管理。本包不会变更邮箱或 DNS。
控制台入口使用 https://gateway.tokenocean.net/ 。安装包不包含网关后台、凭据或登录数据库。

03  数据与内容边界

当前 Market Connect 展示六大洲的 12 条匿名示例，页面明确注明为示例。没有真实客户、价格或资源库存。供需申请通过邮件交给团队审核，不会直接上墙。
大会二维码已指向 https://tokenocean.net/#post 。先部署到测试域名时，扫码仍会访问正式域名。
内容位于 public/content.js。Insights Lab 内含英文简报和原发布机构链接。请在正式对外前审核文案、引用和授权，不将示例当作已签约项目。全球地图连线仅供示意。
请勿将真实公司联系人、底价、精确机房地址等私密字段写入静态文件。静态站内的内容都可被访问。将来接入真实数据时，服务端只应下发审核过的公开字段，同时更新页面的示例声明、数据说明和关联关系。
已去除内部选稿图、审阅目录与预览平台依赖。浏览器可直接访问正式站，无需 ChatGPT 登录。

04  切换与回退

先备份原站文件和服务器配置，在独立测试地址或新版本目录验收。检查以下项目后再切换正式站点。
  □ 首页和手机菜单正常，四类产品可以展开及进入详情页。
  □ /#global 可以选择区域，/#market 可以按区域和供需类型筛选。
  □ /#wall 能轮播，正式域名切换后扫码可进入 /#post。
  □ /#insights、/#library、/#partners、/#company 与 /#contact 可以直接打开。
  □ 页脚和表单邮箱为 BD@tokenocean.net。用已授权的测试账户确认邮件实际送达。
  □ Token Console 继续打开既有网关。主站原 URL 如需保留，请沿用原站重定向规则。
服务器应正确提供 HTML、JS、CSS、PNG、WebP 和 SVG。刷新 CDN 及浏览器缓存，确保 index.html 和脚本版本一致。
如需回退，切回原站目录或原容器上游，再刷新首页及静态资源缓存。
