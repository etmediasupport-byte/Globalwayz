#!/usr/bin/env bash
# Compressed MySQL backup with retention, for cron on the VPS. Not scheduled yet.
#
# Required: DB_NAME, BACKUP_DIR (private, outside the web root), and
# MYSQL_DEFAULTS_FILE: a chmod 600 file with a [client] section (host, user, password),
# which keeps the password out of the process list.
# Optional: RETENTION_DAYS (default 14).
set -euo pipefail
umask 077

: "${DB_NAME:?}" "${BACKUP_DIR:?}" "${MYSQL_DEFAULTS_FILE:?}"

mkdir -p "$BACKUP_DIR"
target="$BACKUP_DIR/${DB_NAME}-$(date -u +%Y%m%dT%H%M%SZ).sql.gz"
trap 'rm -f "$target.partial"' EXIT

mysqldump --defaults-extra-file="$MYSQL_DEFAULTS_FILE" \
  --single-transaction --routines --triggers "$DB_NAME" | gzip > "$target.partial"
mv "$target.partial" "$target"

# Runs only after a successful backup, so failures never delete the last good copies.
find "$BACKUP_DIR" -maxdepth 1 -name "${DB_NAME}-*.sql.gz" -mtime "+${RETENTION_DAYS:-14}" -delete

echo "Backup written to $target"
