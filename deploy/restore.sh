#!/bin/sh
# Restore a backup into the running stack:  sh deploy/restore.sh backups/slotease-YYYYMMDD-HHMM.dump
# Replaces ALL data in the database with the backup's contents.
set -e
[ -f "$1" ] || { echo "usage: $0 <backup.dump>"; exit 1; }
. ./.env.prod
docker compose -f docker-compose.prod.yml --env-file .env.prod exec -T -e PGPASSWORD="$POSTGRES_PASSWORD" db \
  pg_restore --clean --if-exists -U "$POSTGRES_USER" -d "$POSTGRES_DB" < "$1"
echo "restored $1"
