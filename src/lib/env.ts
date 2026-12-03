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
    .url("APP_URL precisa ser uma URL completa, por exemplo https://aprova.carapeto.eu")
    .transform((v) => v.replace(/\/+$/, "")),
  EMAIL_REMETENTE: z
    .string({ error: "EMAIL_REMETENTE não foi definida" })
    .min(3, "EMAIL_REMETENTE não foi definida")
    .refine((v) => /<[^@\s]+@[^>\s]+>$|^[^@\s]+@[^@\s]+$/.test(v.trim()), {
      message: 'EMAIL_REMETENTE precisa ser um e-mail, por exemplo "Global AD Aprova <aprova@carapeto.eu>"',
    }),
  /** Chave do Resend. Sem ela (só fora de produção), os e-mails vão para o log. */
  RESEND_API_KEY: z.string().trim().optional().transform((v) => v || undefined),
  /** Id do Drive compartilhado da Global AD (Aprova-App), onde fica uma pasta por cliente. */
  GOOGLE_DRIVE_ID: z.string().trim().optional().transform((v) => v || undefined),
  /** Caminho do JSON da conta de serviço (dentro do contêiner: /run/segredos/google.json). */
  GOOGLE_CREDENCIAIS: z.string().trim().optional().transform((v) => v || undefined),
  /** Só se usar delegação em todo o domínio: e-mail do usuário em nome de quem agir. */
  GOOGLE_IMPERSONAR: z.string().trim().optional().transform((v) => v || undefined),
}).superRefine((v, ctx) => {
  if (v.NODE_ENV === "production" && !v.RESEND_API_KEY) {
    ctx.addIssue({
      code: "custom",
      path: ["RESEND_API_KEY"],
      message: "RESEND_API_KEY é obrigatória em produção",
    });
  }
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
