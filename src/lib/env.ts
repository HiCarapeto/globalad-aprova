import { z } from "zod";

/**
 * Variáveis de ambiente do app, validadas na partida.
 * Toda configuração vem do .env (ver .env.example). Se faltar algo, o app
 * não sobe e a mensagem diz qual chave corrigir.
 */
const esquema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z
    .string({ error: "DATABASE_URL não foi definida" })
    .url("DATABASE_URL precisa ser uma URL (postgresql://usuario:senha@host:5432/banco)")
    .refine((v) => v.startsWith("postgres://") || v.startsWith("postgresql://"), {
      message: "DATABASE_URL precisa começar com postgresql://",
    }),
  APP_URL: z
    .string({ error: "APP_URL não foi definida" })
    .url("APP_URL precisa ser uma URL completa, por exemplo https://aprova.carapeto.eu"),
});

export type Env = z.infer<typeof esquema>;

export function lerEnv(origem: Record<string, string | undefined> = process.env): Env {
  const resultado = esquema.safeParse(origem);
  if (!resultado.success) {
    const problemas = resultado.error.issues
      .map((i) => `  - ${i.path.join(".") || "(raiz)"}: ${i.message}`)
      .join("\n");
    throw new Error(`Configuração inválida no .env:\n${problemas}`);
  }
  return resultado.data;
}

let cache: Env | undefined;

/** Variáveis validadas (lidas uma vez por processo). */
export function env(): Env {
  cache ??= lerEnv();
  return cache;
}
