import type { Usuario } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { REDES } from "@/lib/regras-clientes";

type Quem = Pick<Usuario, "id" | "papel">;

const clientesDe = (u: Quem) =>
  u.papel === "admin" ? { excluidoEm: null } : { excluidoEm: null, usuarios: { some: { usuarioId: u.id } } };

/** Histórico da publicação, do mais novo para o mais antigo. */
export function historico(publicacaoId: string) {
  return db().evento.findMany({
    where: { publicacaoId },
    orderBy: { criadoEm: "desc" },
    include: { autor: { select: { nome: true } }, variante: { select: { rede: true } } },
  });
}

export function contarNaoLidas(usuarioId: string) {
  return db().notificacao.count({ where: { destinatarioId: usuarioId, lidaEm: null } });
}

export function notificacoesDe(usuarioId: string, limite = 60) {
  return db().notificacao.findMany({
    where: { destinatarioId: usuarioId },
    orderBy: { criadoEm: "desc" },
    take: limite,
    include: {
      evento: {
        include: {
          autor: { select: { nome: true } },
          variante: { select: { rede: true } },
          publicacao: { select: { id: true, titulo: true, cliente: { select: { nome: true } } } },
        },
      },
    },
  });
}

/** Ao abrir a publicação, as notificações dela ficam lidas (decisão 9). */
export async function marcarLidas(usuarioId: string, publicacaoId: string) {
  await db().notificacao.updateMany({
    where: { destinatarioId: usuarioId, lidaEm: null, evento: { publicacaoId } },
    data: { lidaEm: new Date() },
  });
}

/** O que o cliente tem para decidir: pautas e peças em aprovação, por data. */
export function filaDoCliente(usuario: Quem) {
  return db().publicacao.findMany({
    where: {
      excluidoEm: null,
      cliente: clientesDe(usuario),
      OR: [{ statusPauta: "em_aprovacao" }, { variantes: { some: { excluidoEm: null, status: "em_aprovacao" } } }],
    },
    orderBy: [{ dataBase: "asc" }, { criadoEm: "asc" }],
    select: { id: true, titulo: true, dataBase: true, cliente: { select: { nome: true } } },
  });
}

/** Publicações que o cliente já recebeu (pauta enviada ou alguma peça enviada). */
export function publicacoesDoCliente(usuario: Quem, limite = 30) {
  return db().publicacao.findMany({
    where: {
      excluidoEm: null,
      cliente: clientesDe(usuario),
      OR: [{ statusPauta: { not: "rascunho" } }, { variantes: { some: { versoes: { some: {} } } } }],
    },
    orderBy: { atualizadoEm: "desc" },
    take: limite,
    include: {
      cliente: { select: { nome: true, cor: true, logoDriveId: true, id: true } },
      variantes: { where: { excluidoEm: null }, select: { rede: true, status: true } },
    },
  });
}

/**
 * A publicação como o cliente vê: a pauta (se já foi enviada) e só as redes
 * já enviadas, cada uma com a última versão enviada.
 */
export async function publicacaoParaCliente(usuario: Quem, id: string) {
  const p = await db().publicacao.findFirst({
    where: { id, excluidoEm: null, cliente: clientesDe(usuario) },
    include: {
      cliente: true,
      variantes: {
        where: { excluidoEm: null },
        include: { versoes: { orderBy: { numero: "desc" }, take: 1 } },
      },
    },
  });
  if (!p) return null;
  const enviadas = p.variantes.filter((v) => v.versoes.length > 0);
  if (p.statusPauta === "rascunho" && enviadas.length === 0) return null;
  enviadas.sort((a, b) => REDES.indexOf(a.rede) - REDES.indexOf(b.rede));
  return { ...p, variantes: enviadas };
}
