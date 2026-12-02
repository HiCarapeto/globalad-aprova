import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { env } from "./env";

function criar() {
  const adapter = new PrismaPg({ connectionString: env().DATABASE_URL });
  return new PrismaClient({ adapter });
}

// Em desenvolvimento o Next recarrega módulos; guardar no globalThis evita
// abrir uma conexão nova a cada recarga.
const global = globalThis as unknown as { prisma?: ReturnType<typeof criar> };

export function db() {
  global.prisma ??= criar();
  return global.prisma;
}
