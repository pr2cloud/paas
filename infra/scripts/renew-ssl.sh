#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="${SCRIPT_DIR}/../.env"

if [ -f "$ENV_FILE" ]; then
  set -a
  source "$ENV_FILE"
  set +a
fi

DATA_DIR="${DATA_DIR:-/opt/pr2data}"

DRY_RUN_FLAG=""
if [ "$1" == "--dry-run" ]; then
  DRY_RUN_FLAG="--dry-run"
fi

docker run --rm \
  -v "${DATA_DIR}/certs:/etc/letsencrypt:z" \
  -v "${DATA_DIR}/certs/secrets:/secrets:ro,z" \
  infinityofspace/certbot_dns_duckdns:latest \
  renew --quiet ${DRY_RUN_FLAG}

if [ -z "$DRY_RUN_FLAG" ]; then
  chown -R root:2000 "${DATA_DIR}/certs/live" "${DATA_DIR}/certs/archive"
  chmod -R 750 "${DATA_DIR}/certs/live" "${DATA_DIR}/certs/archive"
  docker exec pr2-gateway nginx -s reload 2>/dev/null || true
  docker restart pr2-stalwart 2>/dev/null || true
fi
