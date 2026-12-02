import type { TipoToken } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { gerarToken, hashDoToken } from "@/lib/seguranca";

/** Validade dos links (especificação: convite 72 h, redefinição 1 h). */
export const VALIDADE_MS: Record<TipoToken, number> = {
  convite: 72 * 60 * 60 * 1000,
  redefinicao: 60 * 60 * 1000,
};

const CAMINHO: Record<TipoToken, string> = {
  convite: "/convite",
  redefinicao: "/redefinir",
};

/**
 * Cria um link de uso único e invalida os anteriores do mesmo tipo.
 * Devolve o link completo; o token só existe nele.
 */
export async function emitirLink(usuarioId: string, tipo: TipoToken): Promise<string> {
  const token = gerarToken();
  const agora = new Date();
  await db().$transaction([
    db().token.updateMany({
      where: { usuarioId, tipo, usadoEm: null, venceEm: { gt: agora } },
      data: { venceEm: agora },
    }),
    db().token.create({
      data: {
        usuarioId,
        tipo,
        hashToken: hashDoToken(token),
        venceEm: new Date(agora.getTime() + VALIDADE_MS[tipo]),
      },
    }),
  ]);
  return `${env().APP_URL}${CAMINHO[tipo]}/${token}`;
}

/** Busca um token ainda válido (sem consumir). */
export async function buscarToken(token: string, tipo: TipoToken) {
  if (!token || token.length > 100) return null;
  const registro = await db().token.findUnique({
    where: { hashToken: hashDoToken(token) },
    include: { usuario: true },
  });
  if (!registro || registro.tipo !== tipo || registro.usadoEm || registro.venceEm <= new Date()) return null;
  const statusEsperado = tipo === "convite" ? "convidado" : "ativo";
  if (registro.usuario.status !== statusEsperado) return null;
  return registro;
}

/** Invalida todos os links ainda válidos de um usuário (ex.: ao desativar). */
export async function invalidarLinks(usuarioId: string) {
  await db().token.updateMany({
    where: { usuarioId, usadoEm: null, venceEm: { gt: new Date() } },
    data: { venceEm: new Date() },
  });
}
