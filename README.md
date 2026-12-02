# Global AD Aprova

Sistema de planejamento e aprovação de conteúdo de redes sociais da Global AD. A equipe cria pautas e publicações; o cliente aprova a pauta e depois a peça de cada rede.

- Especificação (fonte de verdade): [`docs/especificacao.md`](docs/especificacao.md)
- Protótipo de referência: [`docs/referencia/aprova-artefato.html`](docs/referencia/aprova-artefato.html)
- Deploy, backup e migração de VPS: [`docs/deploy.md`](docs/deploy.md)

## Tecnologias

Next.js (TypeScript), PostgreSQL com Prisma, Docker Compose, Caddy para HTTPS. Imagens e vídeos ficam no Google Drive compartilhado de cada cliente, nunca na VPS.

## Estrutura

```
compose.yaml          app + banco (+ proxy Caddy com --profile proxy)
compose.dev.yaml      banco exposto em localhost para desenvolvimento
Dockerfile            imagem do app (Next.js standalone, migra o banco ao subir)
infra/caddy/          Caddyfile do proxy próprio e bloco para o Caddy da VPS
infra/docker/         ponto de entrada do contêiner
prisma/               schema e migrações do banco
src/app/              telas e rotas de API (App Router)
src/lib/              configuração (.env), banco e integrações
scripts/              backup e restauração do banco
docs/                 especificação, protótipo e deploy
```

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento em http://localhost:3000 |
| `npm run lint` | ESLint |
| `npm run typecheck` | Checagem de tipos |
| `npm test` | Testes (Vitest) |
| `npm run build` | Build de produção |
| `npm run db:migrate` | Cria e aplica uma migração em desenvolvimento |

Configuração em `.env` (modelo em `.env.example`). O `.env`, as chaves do Google (pasta `segredos/`) e os dumps do banco nunca vão para o Git.
