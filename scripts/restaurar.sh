#!/usr/bin/env bash
# Restaura um dump gerado por scripts/backup.sh. SUBSTITUI os dados atuais.
# Uso: scripts/restaurar.sh /var/backups/aprova/aprova-AAAAMMDD-HHMMSS.dump
set -euo pipefail

cd "$(dirname "$0")/.."

dump="${1:-}"
if [[ -z "$dump" || ! -f "$dump" ]]; then
  echo "Uso: $0 caminho/do/arquivo.dump" >&2
  exit 1
fi

echo "Isto vai APAGAR os dados atuais do banco e restaurar: $dump"
read -r -p "Digite RESTAURAR para continuar: " resposta
[[ "$resposta" == "RESTAURAR" ]] || { echo "Cancelado."; exit 1; }

docker compose up -d db
docker compose stop app || true

docker compose exec -T db sh -c \
  'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner --exit-on-error' \
  < "$dump"

docker compose up -d app
echo "Restauração concluída."
