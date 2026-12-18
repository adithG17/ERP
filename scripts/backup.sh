#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./data/backups}"
CONTAINER_NAME="${CONTAINER_NAME:-garment-erp-db}"
DB_USER="${POSTGRES_USER:-erp_admin}"
DB_NAME="${POSTGRES_DB:-garment_erp}"
RETAIN_COUNT="${RETAIN_COUNT:-7}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"

mkdir -p "$BACKUP_DIR"

echo "Running pg_dump from container '$CONTAINER_NAME'..."
docker exec "$CONTAINER_NAME" pg_dump -U "$DB_USER" -d "$DB_NAME" -F c -f "/backups/db_${TIMESTAMP}.dump"

if [ -d "./data/uploads" ] && [ "$(ls -A ./data/uploads)" ]; then
  echo "Archiving ./data/uploads..."
  tar -czf "${BACKUP_DIR}/uploads_${TIMESTAMP}.tar.gz" -C ./data uploads
fi

ls -1t "${BACKUP_DIR}"/db_*.dump 2>/dev/null | tail -n +"$((RETAIN_COUNT + 1))" | xargs -r rm -f
ls -1t "${BACKUP_DIR}"/uploads_*.tar.gz 2>/dev/null | tail -n +"$((RETAIN_COUNT + 1))" | xargs -r rm -f

echo "Backup completed: ${BACKUP_DIR}/db_${TIMESTAMP}.dump"
