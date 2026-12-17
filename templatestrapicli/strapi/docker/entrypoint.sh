#!/bin/sh
set -e
cd /srv/app

# 仅「启动服务」时检查；npm ci / npm run build 等命令直接执行
if [ "$1" = "npm" ] && [ "$2" = "run" ] && [ "$3" = "start" ]; then
  if [ ! -f node_modules/@strapi/strapi/package.json ]; then
    echo "[strapi] 未安装依赖。请先执行: docker compose run --rm strapi npm ci"
    exit 1
  fi
  if [ "${NODE_ENV:-production}" = "production" ]; then
    # Strapi 5 + TS：npm run build → dist/（Admin 静态资源在 dist/build/）
    if [ ! -d dist ] && [ ! -d build ]; then
      echo "[strapi] 未构建 admin。请先执行: docker compose run --rm strapi npm run build"
      echo "[strapi] 构建成功后应存在 dist/（或纯 JS 项目的 build/）"
      exit 1
    fi
  fi
fi

exec "$@"
