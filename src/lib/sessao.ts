import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import type { Papel, Usuario } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { gerarToken, hashDoToken } from "@/lib/seguranca";

/** Sessão de 30 dias (especificação). */
export const DURACAO_SESSAO_MS = 30 * 24 * 60 * 60 * 1000;

function cookieSeguro() {
  return env().APP_URL.startsWith("https://");
}

/** Com HTTPS, o prefixo __Host- impede que outro subdomínio sobrescreva o cookie. */
function nomeDoCookie() {
  return cookieSeguro() ? "__Host-aprova_sessao" : "aprova_sessao";
}

/** IP do visitante (o Caddy repassa no X-Forwarded-For). */
export async function ipDoVisitante(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "desconhecido";
}

export async function criarSessao(usuarioId: string) {
  const token = gerarToken();
  const venceEm = new Date(Date.now() + DURACAO_SESSAO_MS);
  const h = await headers();
  await db().sessao.create({
    data: {
      usuarioId,
      hashToken: hashDoToken(token),
      venceEm,
      ip: await ipDoVisitante(),
      agente: h.get("user-agent")?.slice(0, 300) ?? null,
    },
  });
  (await cookies()).set(nomeDoCookie(), token, {
    httpOnly: true,
    secure: cookieSeguro(),
    sameSite: "lax",
    path: "/",
    expires: venceEm,
  });
}

export type SessaoAtual = { sessaoId: string; usuario: Usuario };

/** Sessão do pedido atual (uma consulta por pedido). Só vale para usuário ativo. */
export const obterSessao = cache(async (): Promise<SessaoAtual | null> => {
  const token = (await cookies()).get(nomeDoCookie())?.value;
  if (!token) return null;
  const sessao = await db().sessao.findUnique({
    where: { hashToken: hashDoToken(token) },
    include: { usuario: true },
  });
  if (!sessao) return null;
  if (sessao.venceEm <= new Date()) {
    await db().sessao.delete({ where: { id: sessao.id } }).catch(() => {});
    return null;
  }
  if (sessao.usuario.status !== "ativo") return null;
  return { sessaoId: sessao.id, usuario: sessao.usuario };
});

/** Exige login (e, se informado, um dos papéis). Sem login, vai para /entrar. */
export async function exigirUsuario(papeis?: Papel[]): Promise<Usuario> {
  const sessao = await obterSessao();
  if (!sessao) redirect("/entrar");
  if (papeis && !papeis.includes(sessao.usuario.papel)) notFound();
  return sessao.usuario;
}

/** Encerra a sessão deste navegador. */
export async function encerrarSessaoAtual() {
  const sessao = await obterSessao();
  if (sessao) await db().sessao.deleteMany({ where: { id: sessao.sessaoId } });
  (await cookies()).delete(nomeDoCookie());
}

/** Encerra todas as sessões de um usuário, em todos os dispositivos. */
export async function encerrarTodasAsSessoes(usuarioId: string) {
  await db().sessao.deleteMany({ where: { usuarioId } });
}
