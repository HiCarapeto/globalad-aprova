import type { Formato, Rede, StatusPauta, StatusVariante, Usuario } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { REDES } from "@/lib/regras-clientes";

/**
 * Um card por peça (rede), para calendário, kanban, visão por rede, grade e
 * lista (decisão 1 da etapa 7). A equipe vê o estado atual; o cliente vê só as
 * peças já enviadas, com a data e a mídia da última versão enviada.
 */
export type Peca = {
  id: string;
  publicacaoId: string;
  titulo: string;
  rede: Rede;
  formato: Formato;
  status: StatusVariante;
  statusPauta: StatusPauta;
  data: Date | null;
  gaveta: boolean;
  cliente: { id: string; nome: string; cor: string | null };
  miniatura: string | null;
  video: boolean;
  versao: number | null;
  /** Último comentário do cliente (ajuste, reprovação, stand by) */
  nota: string | null;
  /** O cliente pediu para usar este conteúdo da gaveta */
  pedidoUso: boolean;
  /** Status de antes do stand by (para "retomar" no kanban) */
  antesDoStandby: StatusVariante | null;
};

type Quem = Pick<Usuario, "id" | "papel">;

type MidiaRetrato = { id: string; tipo: "imagem" | "video" };

const clientesDe = (u: Quem, clienteId?: string) => ({
  excluidoEm: null,
  ...(clienteId ? { id: clienteId } : {}),
  ...(u.papel === "admin" ? {} : { usuarios: { some: { usuarioId: u.id } } }),
});

async function montar(usuario: Quem, where: object): Promise<Peca[]> {
  const ehCliente = usuario.papel === "cliente";
  const variantes = await db().variante.findMany({
    where: {
      excluidoEm: null,
      ...(ehCliente ? { versoes: { some: {} } } : {}),
      ...where,
    },
    include: {
      publicacao: { include: { cliente: { select: { id: true, nome: true, cor: true } } } },
      versoes: { orderBy: { numero: "desc" }, take: 1 },
      midias: { where: { excluidoEm: null, uso: "peca" }, orderBy: [{ ordem: "asc" }, { criadoEm: "asc" }], take: 1 },
    },
  });
  if (variantes.length === 0) return [];

  // Mídia-modelo das publicações (para redes sem mídia própria)
  const modelos = await db().midia.findMany({
    where: { publicacaoId: { in: [...new Set(variantes.map((v) => v.publicacaoId))] }, varianteId: null, uso: "peca", excluidoEm: null },
    orderBy: [{ ordem: "asc" }, { criadoEm: "asc" }],
  });
  const primeiroModelo = new Map<string, (typeof modelos)[number]>();
  for (const m of modelos) if (!primeiroModelo.has(m.publicacaoId)) primeiroModelo.set(m.publicacaoId, m);

  // Eventos recentes: nota do cliente, pedido de uso, status antes do stand by
  const eventos = await db().evento.findMany({
    where: { varianteId: { in: variantes.map((v) => v.id) } },
    orderBy: { criadoEm: "desc" },
    select: { varianteId: true, acao: true, comentario: true, papelAutor: true, statusAnterior: true, statusNovo: true },
  });
  const porVariante = new Map<string, typeof eventos>();
  for (const e of eventos) {
    const lista = porVariante.get(e.varianteId!) ?? [];
    lista.push(e);
    porVariante.set(e.varianteId!, lista);
  }

  return variantes.map((v): Peca => {
    const versao = v.versoes[0] ?? null;
    const evs = porVariante.get(v.id) ?? [];
    let miniatura: string | null = null;
    let video = false;
    if (ehCliente && versao) {
      const m = (versao.midias as MidiaRetrato[])[0];
      if (m) {
        miniatura = `/api/midias/${m.id}?miniatura=1`;
        video = m.tipo === "video";
      }
    } else {
      const m = v.midias[0] ?? primeiroModelo.get(v.publicacaoId);
      if (m) {
        miniatura = `/api/midias/${m.id}?miniatura=1`;
        video = m.tipo === "video";
      }
    }
    const nota = evs.find((e) => e.papelAutor === "cliente" && e.comentario && ["ajuste", "reprovar", "standby"].includes(e.acao));
    return {
      id: v.id,
      publicacaoId: v.publicacaoId,
      titulo: v.publicacao.titulo,
      rede: v.rede,
      formato: ehCliente && versao ? versao.formato : v.formato,
      status: v.status,
      statusPauta: v.publicacao.statusPauta,
      data: ehCliente && versao ? (versao.dataPublicacao ?? null) : (v.dataPublicacao ?? v.publicacao.dataBase),
      gaveta: v.publicacao.gaveta,
      cliente: v.publicacao.cliente,
      miniatura,
      video,
      versao: versao?.numero ?? null,
      nota: ["ajuste_solicitado", "reprovada", "standby"].includes(v.status) ? (nota?.comentario ?? null) : null,
      pedidoUso: v.status === "gaveta" && evs[0]?.acao === "pedir_uso",
      antesDoStandby: v.status === "standby" ? ((evs.find((e) => e.statusNovo === "standby")?.statusAnterior as StatusVariante) ?? null) : null,
    };
  });
}

const porData = (a: Peca, b: Peca) =>
  (a.data?.getTime() ?? 0) - (b.data?.getTime() ?? 0) || a.titulo.localeCompare(b.titulo) || REDES.indexOf(a.rede) - REDES.indexOf(b.rede);

/** Peças com data dentro do mês (horário de Brasília já resolvido em inicio/fim). */
export async function pecasDoMes(usuario: Quem, f: { inicio: Date; fim: Date; clienteId?: string }): Promise<Peca[]> {
  const noMes = { gte: f.inicio, lt: f.fim };
  const pecas = await montar(usuario, {
    publicacao: { excluidoEm: null, cliente: clientesDe(usuario, f.clienteId) },
    OR: [
      { dataPublicacao: noMes },
      { dataPublicacao: null, publicacao: { dataBase: noMes } },
      { versoes: { some: { dataPublicacao: noMes } } },
    ],
  });
  return pecas.filter((p) => p.data && p.data >= f.inicio && p.data < f.fim).sort(porData);
}

/** Gaveta: peças aprovadas sem data, e (equipe) peças de gaveta ainda em produção. */
export async function pecasDaGaveta(usuario: Quem, clienteId?: string) {
  const pecas = await montar(usuario, {
    publicacao: { excluidoEm: null, cliente: clientesDe(usuario, clienteId) },
    OR: [{ status: "gaveta" }, { publicacao: { gaveta: true }, status: { notIn: ["publicada", "cancelada", "reprovada", "aprovada"] } }],
  });
  return {
    naGaveta: pecas.filter((p) => p.status === "gaveta").sort((a, b) => Number(b.pedidoUso) - Number(a.pedidoUso) || a.titulo.localeCompare(b.titulo)),
    emProducao: pecas.filter((p) => p.status !== "gaveta").sort((a, b) => a.titulo.localeCompare(b.titulo)),
  };
}
