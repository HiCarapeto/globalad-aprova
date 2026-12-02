# syntax=docker/dockerfile:1

# Imagem do Global AD Aprova: Next.js em modo standalone, usuário sem privilégios.
# Ao subir, aplica as migrações pendentes do banco e depois inicia o servidor.

FROM node:22-bookworm-slim AS base
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# Dependências (o postinstall gera o cliente do Prisma a partir do schema)
FROM base AS deps
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund

# Build do Next.js
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate && npm run build

# CLI do Prisma isolada, só para aplicar migrações na subida
FROM base AS migracao
WORKDIR /opt/migracao
COPY package.json /tmp/package.json
RUN echo '{"private":true}' > package.json \
 && npm install --omit=dev --no-audit --no-fund \
      "prisma@$(node -p "require('/tmp/package.json').devDependencies.prisma")"

# Imagem final
FROM base AS final
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN groupadd --system --gid 1001 app \
 && useradd --system --uid 1001 --gid app --no-create-home app
COPY --from=migracao /opt/migracao/node_modules /opt/migracao/node_modules
COPY prisma.config.ts /opt/migracao/
COPY prisma /opt/migracao/prisma
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY infra/docker/iniciar.sh /usr/local/bin/iniciar
COPY --chown=app:app infra/docker/criar-admin.mjs ./criar-admin.mjs
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/saude').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["iniciar"]
