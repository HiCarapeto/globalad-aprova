#!/usr/bin/env bash
# Atualiza o Aprova na VPS: código da main, imagem nova e reinício do app.
#
# Chamado pelo GitHub Actions via SSH (usuário "deploy", comando forçado no
# authorized_keys) ou à mão:  sudo -u deploy /opt/aprova/scripts/deploy.sh
#
# Aceita opcionalmente a tag da imagem (ex.: sha-1a2b3c4), recebida em
# SSH_ORIGINAL_COMMAND ou como 1º argumento. Sem tag, usa APP_TAG do .env.
# Com "teste", só confirma que a conexão funciona, sem mudar nada.
set -euo pipefail

cd "$(dirname "$0")/.."

# Tudo dentro de uma função: o bash lê o script inteiro antes de executar,
# então o git pode atualizar este arquivo no meio do deploy sem problema.
principal() {
  tag="${SSH_ORIGINAL_COMMAND:-${1:-}}"
  if [[ "$tag" == "teste" ]]; then
    echo "Conexão de deploy ok em $(hostname), pasta $(pwd)"
    exit 0
  fi

  if [[ -n "$tag" ]]; then
    if [[ ! "$tag" =~ ^sha-[0-9a-f]{7,40}$ ]]; then
      echo "Tag inválida: '$tag' (esperado sha-<commit>)" >&2
      exit 2
    fi
    export APP_TAG="$tag"
  fi

  echo "==> Atualizando o código (main)"
  git fetch --quiet origin main
  git checkout --quiet main
  git merge --quiet --ff-only origin/main
  git log --oneline -1

  echo "==> Baixando a imagem ${APP_TAG:-(APP_TAG do .env)}"
  docker compose pull --quiet app

  echo "==> Reiniciando"
  docker compose up -d --remove-orphans

  echo "==> Esperando o app responder"
  porta="$(grep -E '^APP_PORTA=' .env | cut -d= -f2- || true)"
  porta="${porta:-3010}"
  for _ in $(seq 1 30); do
    if resposta="$(curl -fsS "http://127.0.0.1:${porta}/api/saude" 2>/dev/null)"; then
      echo "$resposta"
      echo "==> Deploy concluído"
      docker image prune -f >/dev/null
      exit 0
    fi
    sleep 3
  done

  echo "O app não respondeu em 90 segundos. Últimas linhas do log:" >&2
  docker compose logs --tail=40 app >&2
  exit 1
}

principal "$@"
