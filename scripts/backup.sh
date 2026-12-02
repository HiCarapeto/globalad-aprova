#!/usr/bin/env bash
# Dump do banco do Aprova (formato custom do pg_dump, já comprimido).
# Uso: scripts/backup.sh            (rodar na pasta do projeto ou de qualquer lugar)
# Agendado pelo cron, uma vez por dia (ver docs/deploy.md).
set -euo pipefail

cd "$(dirname "$0")/.."

# Lê BACKUP_DIR e BACKUP_DIAS do .env, se existirem
if [[ -f .env ]]; then
  BACKUP_DIR="${BACKUP_DIR:-$(grep -E '^BACKUP_DIR=' .env | cut -d= -f2- || true)}"
  BACKUP_DIAS="${BACKUP_DIAS:-$(grep -E '^BACKUP_DIAS=' .env | cut -d= -f2- || true)}"
fi
DESTINO="${BACKUP_DIR:-/var/backups/aprova}"
DIAS="${BACKUP_DIAS:-14}"

mkdir -p "$DESTINO"
chmod 700 "$DESTINO"

arquivo="$DESTINO/aprova-$(date +%Y%m%d-%H%M%S).dump"

# Grava num arquivo temporário e só renomeia se o dump terminar bem
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom' \
  > "$arquivo.parcial"
mv "$arquivo.parcial" "$arquivo"
chmod 600 "$arquivo"

# Apaga dumps mais antigos que o prazo
find "$DESTINO" -maxdepth 1 -name 'aprova-*.dump' -mtime +"$DIAS" -delete
find "$DESTINO" -maxdepth 1 -name 'aprova-*.dump.parcial' -mtime +1 -delete

echo "Backup gravado em $arquivo ($(du -h "$arquivo" | cut -f1))"
