#!/usr/bin/env bash
# 10 号工单：每日备份——MySQL 转储 + Strapi uploads 归档 → 华为云 OBS。
#
# 运行位置：ECS 宿主（cron 定义见 backup.cron；docker compose 与 obsutil 需预装）。
# 凭证一律走环境变量（本脚本读 deploy/../.env 即 deploy/.env，或继承进程环境），
# 密码/AK/SK 不落宿主命令行与脚本；obsutil 配置写入进程私有临时 HOME，用完即删。
#
# 用法：
#   ./backup.sh            正常执行：产出 → 推 OBS → 清理过期本地备份
#   ./backup.sh --dry-run  仅产出文件（不推 OBS、不清理），供本地/部署日验证
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="${SCRIPT_DIR}/../.env"
COMPOSE_FILE="${SCRIPT_DIR}/../docker-compose.yml"

DRY_RUN=0
if [ "${1:-}" = "--dry-run" ]; then DRY_RUN=1; fi

# deploy/.env 存在则全量导出（BACKUP_*/OBS_*/MYSQL_* 也可直接用进程环境提供）
if [ -f "$ENV_FILE" ]; then
  set -a
  # shellcheck disable=SC1090
  . "$ENV_FILE"
  set +a
fi

: "${MYSQL_DATABASE:?需要 MYSQL_DATABASE（deploy/.env 或环境）}"
: "${MYSQL_ROOT_PASSWORD:?需要 MYSQL_ROOT_PASSWORD（deploy/.env 或环境）}"
BACKUP_DIR="${BACKUP_DIR:-/data/template-cms-backup}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
# 与 docker-compose.yml 顶层 name 一致（uploads named volume = <project>_strapi_uploads）
COMPOSE_PROJECT="${COMPOSE_PROJECT:-template-cms}"

STAMP="$(date +%Y%m%d-%H%M%S)"
MYSQL_DUMP="${MYSQL_DATABASE}-${STAMP}.sql.gz"
UPLOADS_ARCHIVE="uploads-${STAMP}.tar.gz"

command -v docker >/dev/null 2>&1 || { echo "[backup] 缺 docker"; exit 1; }
if [ "$DRY_RUN" = 0 ]; then
  command -v obsutil >/dev/null 2>&1 || { echo "[backup] 缺 obsutil（README 安装节）"; exit 1; }
fi

mkdir -p "$BACKUP_DIR"
echo "[backup] 产物目录: ${BACKUP_DIR}"

# ---- 1) MySQL 转储：mysqldump 在 mysql 容器内执行，root 密码留在容器 env ----
echo "[backup] mysqldump → ${MYSQL_DUMP}"
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T mysql \
  sh -c 'exec mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines --triggers "$MYSQL_DATABASE"' \
  | gzip > "${BACKUP_DIR}/${MYSQL_DUMP}"

# ---- 2) uploads 归档：named volume 挂临时容器 tar，不依赖宿主 volume 路径 ----
echo "[backup] uploads → ${UPLOADS_ARCHIVE}"
docker run --rm \
  --volume "${COMPOSE_PROJECT}_strapi_uploads:/data:ro" \
  --volume "${BACKUP_DIR}:/backup" \
  alpine:3.20 \
  tar czf "/backup/${UPLOADS_ARCHIVE}" -C /data .

ls -lh "${BACKUP_DIR}/${MYSQL_DUMP}" "${BACKUP_DIR}/${UPLOADS_ARCHIVE}"

# ---- 3) 推 OBS（dry-run 到此为止）----
if [ "$DRY_RUN" = 1 ]; then
  echo "[backup] --dry-run：跳过 OBS 上传与过期清理"
  exit 0
fi

: "${OBS_AK:?需要 OBS_AK（仅 OBS 权限的子账号 AK）}"
: "${OBS_SK:?需要 OBS_SK}"
: "${OBS_BUCKET:?需要 OBS_BUCKET}"
: "${OBS_ENDPOINT:?需要 OBS_ENDPOINT}"
# obsutil 凭证写入临时 HOME，不污染 root 家目录
OBSUTIL_HOME="$(mktemp -d)"
trap 'rm -rf "$OBSUTIL_HOME"' EXIT
HOME="$OBSUTIL_HOME" obsutil config -i "$OBS_AK" -k "$OBS_SK" -e "$OBS_ENDPOINT" >/dev/null
HOME="$OBSUTIL_HOME" obsutil cp "${BACKUP_DIR}/${MYSQL_DUMP}"     "obs://${OBS_BUCKET}/db/${MYSQL_DUMP}" -f -u
HOME="$OBSUTIL_HOME" obsutil cp "${BACKUP_DIR}/${UPLOADS_ARCHIVE}" "obs://${OBS_BUCKET}/uploads/${UPLOADS_ARCHIVE}" -f -u

# ---- 4) 本地过期清理（OBS 侧生命周期用控制台配置）----
echo "[backup] 清理 ${RETENTION_DAYS} 天前的本地备份"
find "$BACKUP_DIR" -maxdepth 1 -type f \( -name '*.sql.gz' -o -name 'uploads-*.tar.gz' \) \
  -mtime "+${RETENTION_DAYS}" -delete

echo "[backup] 完成（db=${MYSQL_DUMP}, uploads=${UPLOADS_ARCHIVE}）"
