#!/bin/sh
# Ponto de entrada do contêiner do app: migra o banco e inicia o Next.js.
set -eu

echo "[iniciar] aplicando migrações do banco..."
cd /opt/migracao
node node_modules/prisma/build/index.js migrate deploy

echo "[iniciar] iniciando o servidor..."
cd /app
exec node server.js
