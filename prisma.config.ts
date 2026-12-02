import { defineConfig } from "prisma/config";

// Fora do Docker, carrega o .env da raiz (no contêiner as variáveis já vêm do compose).
try {
  process.loadEnvFile();
} catch {
  // sem .env: segue com as variáveis do ambiente
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Lido sem exigir: o `prisma generate` (no build e no CI) roda sem banco.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
