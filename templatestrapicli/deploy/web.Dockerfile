# syntax=docker/dockerfile:1
# 10 号工单：web（Next.js）生产镜像。构建上下文 = web/（见 deploy/docker-compose.yml
# 的 build.context），COPY 路径以 web/ 为根；Dockerfile 本身置于 context 外（deploy/）。
#
# 基础镜像与 strapi/Dockerfile 一致（node:20-alpine；国内构建机可经
# --build-arg BASE_IMAGE 换用镜像源转推地址）。
# 三段：deps（pnpm 装依赖）→ build（ARG 注入 URL 固化 sitemap/robots）→ runner
# （standalone 产物 + non-root；HOSTNAME=0.0.0.0 对应 next.config standalone 形态）。

# 默认官方镜像；受限于构建机网络的可用 --build-arg 覆盖为镜像源转推地址
ARG BASE_IMAGE=node:20-alpine

FROM ${BASE_IMAGE} AS deps
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 \
    NPM_CONFIG_REGISTRY=https://repo.huaweicloud.com/repository/npm/ \
    COREPACK_NPM_REGISTRY=https://repo.huaweicloud.com/repository/npm/
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM ${BASE_IMAGE} AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 \
    NPM_CONFIG_REGISTRY=https://repo.huaweicloud.com/repository/npm/ \
    COREPACK_NPM_REGISTRY=https://repo.huaweicloud.com/repository/npm/
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# 09 号 SEO 注记：sitemap/robots 无动态 API，SITE_URL 必须 build 期可见；
# 静态页/sitemap build 期取数需要 STRAPI_URL 可达（runbook 构建顺序前置条件）
ARG SITE_URL
ARG STRAPI_URL
ENV SITE_URL=${SITE_URL} STRAPI_URL=${STRAPI_URL}
RUN pnpm build

FROM ${BASE_IMAGE} AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
# standalone 输出不含 .next/static 与 public，手动补齐（Next 文档要求）
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
# named volume 首挂时按镜像内目录属主初始化：预建 cache 归 node，容器才能写
RUN mkdir -p /app/.next/cache && chown node:node /app/.next/cache
USER node
EXPOSE 3000
CMD ["node", "server.js"]
