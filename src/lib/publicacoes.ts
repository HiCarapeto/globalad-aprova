import type { Formato, Rede, Usuario } from "@/generated/prisma/client";
import { garantirPastaDoCliente } from "@/lib/clientes";
import { chaveDoMes } from "@/lib/datas";
import { db } from "@/lib/db";
import { garantirSubpasta, renomearPasta } from "@/lib/google/drive";
import { REDES, type Entrada } from "@/lib/regras-clientes";
import { nomeDePasta, validarPauta, validarRedes, validarVariante } from "@/lib/regras-publicacoes";
import { FORMATOS_POR_REDE } from "@/lib/redes";
import type { Resultado } from "@/lib/usuarios";

type Quem = Pick<Usuario, "id" | "papel">;

const ok = (aviso?: string): Resultado => ({ ok: true, aviso });
const erro = (mensagem: string): Resultado => ({ ok: false, erro: mensagem });

/** Filtro de publicações que a equipe pode ver/editar (clientes atribuídos; admin vê todas). */
function ondeVisivel(usuario: Quem) {
  return {
    cliente: {
      excluidoEm: null,
      ...(usuario.papel === "admin" ? {} : { usuarios: { some: { usuarioId: usuario.id } } }),
    },
  };
}

/** Publicação que a pessoa pode editar (só equipe e admin, nesta etapa). */
export async function publicacaoEditavel(usuario: Quem, id: string) {
  if (usuario.papel === "cliente") return null;
  return db().publicacao.findFirst({ where: { id, excluidoEm: null, ...ondeVisivel(usuario) } });
}

export function listarPublicacoes(usuario: Quem, filtro: { clienteId?: string; inicio?: Date; fim?: Date }) {
  return db().publicacao.findMany({
    where: {
      excluidoEm: null,
      ...ondeVisivel(usuario),
      ...(filtro.clienteId ? { clienteId: filtro.clienteId } : {}),
      OR: [{ dataBase: { gte: filtro.inicio, lt: filtro.fim } }, { gaveta: true }],
    },
    orderBy: [{ dataBase: "asc" }, { criadoEm: "asc" }],
    include: {
      cliente: { select: { id: true, nome: true, cor: true } },
      variantes: { where: { excluidoEm: null }, select: { rede: true, formato: true, status: true } },
    },
  });
}

export function publicacoesNaLixeira(usuario: Quem) {
  return db().publicacao.findMany({
    where: { excluidoEm: { not: null }, ...ondeVisivel(usuario) },
    orderBy: { excluidoEm: "desc" },
    include: { cliente: { select: { nome: true } } },
  });
}

const ORDEM_REDE = (r: Rede) => REDES.indexOf(r);

/** Publicação com variantes (na ordem das redes) e mídias. */
export async function obterPublicacaoCompleta(id: string) {
  const p = await db().publicacao.findFirst({
    where: { id, excluidoEm: null },
    include: {
      cliente: true,
      responsavel: { select: { id: true, nome: true } },
      variantes: { where: { excluidoEm: null } },
      midias: { where: { excluidoEm: null }, orderBy: [{ ordem: "asc" }, { criadoEm: "asc" }] },
    },
  });
  if (!p) return null;
  p.variantes.sort((a, b) => ORDEM_REDE(a.rede) - ORDEM_REDE(b.rede));
  return p;
}

export async function criarPublicacao(usuario: Quem, e: Entrada): Promise<Resultado & { id?: string }> {
  if (usuario.papel === "cliente") return erro("Sem permissão.");
  const clienteId = String(e.clienteId ?? "");
  const cliente = await db().cliente.findFirst({
    where: { id: clienteId, ...ondeVisivel(usuario).cliente },
  });
  if (!cliente) return erro("Escolha o cliente.");
  const pauta = validarPauta(e);
  if (!pauta.ok) return erro(pauta.erro);
  const redes = validarRedes(e);
  if (!redes.ok) return erro(redes.erro);

  const publicacao = await db().publicacao.create({
    data: {
      ...pauta.dados,
      clienteId,
      responsavelId: pauta.dados.responsavelId ?? cliente.responsavelId ?? (usuario.papel === "equipe" ? usuario.id : null),
      criadoPorId: usuario.id,
      variantes: {
        create: redes.dados.map((rede) => ({ rede, formato: FORMATOS_POR_REDE[rede][0] })),
      },
    },
  });
  return { ok: true, id: publicacao.id };
}

const STATUS_FINAIS = ["publicada", "cancelada", "reprovada"];

export async function salvarPauta(usuario: Quem, id: string, e: Entrada): Promise<Resultado> {
  const atual = await publicacaoEditavel(usuario, id);
  if (!atual) return erro("Publicação não encontrada.");
  if (atual.statusPauta === "em_aprovacao")
    return erro("A pauta está com o cliente para aprovação. Espere a resposta para mudar.");
  if (atual.statusPauta === "reprovada") return erro("Esta pauta foi reprovada. Para recomeçar, duplique a publicação.");
  const pauta = validarPauta(e);
  if (!pauta.ok) return erro(pauta.erro);
  await db().publicacao.update({ where: { id }, data: pauta.dados });
  if (atual.pastaDriveId && atual.titulo !== pauta.dados.titulo) {
    await renomearPasta(atual.pastaDriveId, nomeDePasta(pauta.dados.titulo)).catch((err) =>
      console.error("[drive] não renomeou a pasta da publicação:", err),
    );
  }
  return ok("Pauta salva.");
}

export async function salvarModelo(usuario: Quem, id: string, e: Entrada): Promise<Resultado> {
  if (!(await publicacaoEditavel(usuario, id))) return erro("Publicação não encontrada.");
  const texto = (v: Entrada[string]) => (Array.isArray(v) ? (v[0] ?? "") : (v ?? ""));
  const legendaModelo = texto(e.legendaModelo);
  if (legendaModelo.length > 70_000) return erro("A legenda é longa demais.");
  const recado = texto(e.recadoCliente).trim() || null;
  const nota = texto(e.notaInterna).trim() || null;
  if ((recado?.length ?? 0) > 3000 || (nota?.length ?? 0) > 3000) return erro("Recado e nota podem ter até 3.000 caracteres.");
  await db().publicacao.update({ where: { id }, data: { legendaModelo, recadoCliente: recado, notaInterna: nota } });
  return ok("Modelo salvo.");
}

async function varianteEditavel(usuario: Quem, varianteId: string) {
  const v = await db().variante.findFirst({ where: { id: varianteId, excluidoEm: null }, include: { publicacao: true } });
  if (!v || !(await publicacaoEditavel(usuario, v.publicacaoId))) return null;
  return v;
}

export async function salvarVariante(usuario: Quem, varianteId: string, e: Entrada): Promise<Resultado> {
  const v = await varianteEditavel(usuario, varianteId);
  if (!v) return erro("Rede não encontrada.");
  if (STATUS_FINAIS.includes(v.status)) return erro("Esta peça já foi publicada, cancelada ou reprovada e não pode mais mudar.");
  const dados = validarVariante(v.rede, e);
  if (!dados.ok) return erro(dados.erro);
  await db().variante.update({ where: { id: varianteId }, data: dados.dados });
  return ok("Rede salva.");
}

export async function incluirRede(usuario: Quem, publicacaoId: string, rede: string): Promise<Resultado> {
  if (!(await publicacaoEditavel(usuario, publicacaoId))) return erro("Publicação não encontrada.");
  if (!REDES.includes(rede as Rede)) return erro("Rede desconhecida.");
  const r = rede as Rede;
  const existente = await db().variante.findUnique({ where: { publicacaoId_rede: { publicacaoId, rede: r } } });
  if (existente && !existente.excluidoEm) return erro("Esta rede já está na publicação.");
  if (existente) await db().variante.update({ where: { id: existente.id }, data: { excluidoEm: null } });
  else await db().variante.create({ data: { publicacaoId, rede: r, formato: FORMATOS_POR_REDE[r][0] as Formato } });
  return ok("Rede incluída.");
}

/** Tira a rede (exclusão lógica). Não deixa tirar peça aprovada ou publicada. */
export async function removerRede(usuario: Quem, varianteId: string): Promise<Resultado> {
  const v = await varianteEditavel(usuario, varianteId);
  if (!v) return erro("Rede não encontrada.");
  if (["aprovada", "publicada"].includes(v.status)) return erro("A peça desta rede já foi aprovada; ela não pode ser tirada.");
  const restantes = await db().variante.count({ where: { publicacaoId: v.publicacaoId, excluidoEm: null } });
  if (restantes <= 1) return erro("A publicação precisa ter pelo menos uma rede.");
  await db().variante.update({ where: { id: varianteId }, data: { excluidoEm: new Date() } });
  return ok("Rede tirada da publicação.");
}

/** Copia pauta, variantes e mídias (os arquivos no Drive são os mesmos). */
export async function duplicarPublicacao(usuario: Quem, id: string): Promise<Resultado & { id?: string }> {
  const p = await obterPublicacaoCompleta(id);
  if (!p || !(await publicacaoEditavel(usuario, id))) return erro("Publicação não encontrada.");
  const copia = await db().$transaction(async (tx) => {
    const nova = await tx.publicacao.create({
      data: {
        clienteId: p.clienteId,
        titulo: `Cópia de ${p.titulo}`.slice(0, 150),
        briefing: p.briefing,
        categoria: p.categoria,
        kpi: p.kpi,
        objetivo: p.objetivo,
        dataBase: p.dataBase,
        legendaModelo: p.legendaModelo,
        recadoCliente: p.recadoCliente,
        notaInterna: p.notaInterna,
        gaveta: p.gaveta,
        responsavelId: p.responsavelId,
        criadoPorId: usuario.id,
      },
    });
    const mapa = new Map<string, string>();
    for (const v of p.variantes) {
      // A cópia volta para "em produção": nada do que foi aprovado vale para ela
      const criada = await tx.variante.create({
        data: {
          publicacaoId: nova.id,
          rede: v.rede,
          formato: v.formato,
          titulo: v.titulo,
          legenda: v.legenda,
          dataPublicacao: v.dataPublicacao,
          cta: v.cta,
          link: v.link,
          subtitulo: v.subtitulo,
          enqueteOpcoes: v.enqueteOpcoes,
          enqueteDias: v.enqueteDias,
          impulsionar: v.impulsionar,
          impulsoValor: v.impulsoValor,
          impulsoDias: v.impulsoDias,
          linkDrive: v.linkDrive,
        },
      });
      mapa.set(v.id, criada.id);
    }
    for (const m of p.midias) {
      if (m.varianteId && !mapa.has(m.varianteId)) continue;
      await tx.midia.create({
        data: {
          publicacaoId: nova.id,
          varianteId: m.varianteId ? mapa.get(m.varianteId) : null,
          driveId: m.driveId,
          tipo: m.tipo,
          uso: m.uso,
          ordem: m.ordem,
          nome: m.nome,
          mimeType: m.mimeType,
          tamanho: m.tamanho,
          largura: m.largura,
          altura: m.altura,
          duracaoMs: m.duracaoMs,
          criadoPorId: usuario.id,
        },
      });
    }
    return nova;
  });
  return { ok: true, id: copia.id, aviso: "Publicação duplicada." };
}

export async function excluirPublicacao(usuario: Quem, id: string): Promise<Resultado> {
  if (!(await publicacaoEditavel(usuario, id))) return erro("Publicação não encontrada.");
  await db().publicacao.update({ where: { id }, data: { excluidoEm: new Date() } });
  return ok("Publicação movida para a lixeira.");
}

export async function restaurarPublicacao(usuario: Quem, id: string): Promise<Resultado> {
  if (usuario.papel === "cliente") return erro("Sem permissão.");
  const p = await db().publicacao.findFirst({ where: { id, excluidoEm: { not: null }, ...ondeVisivel(usuario) } });
  if (!p) return erro("Esta publicação não está na lixeira.");
  await db().publicacao.update({ where: { id }, data: { excluidoEm: null } });
  return ok(`“${p.titulo}” foi restaurada.`);
}

/**
 * Pasta da publicação no Drive: Cliente / AAAA-MM (ou Gaveta) / Título.
 * Cria o que faltar e guarda o id na publicação.
 */
export async function garantirPastaDaPublicacao(publicacaoId: string): Promise<string> {
  const p = await db().publicacao.findUniqueOrThrow({ where: { id: publicacaoId } });
  if (p.pastaDriveId) return p.pastaDriveId;
  const pastaCliente = await garantirPastaDoCliente(p.clienteId);
  const pastaMes = await garantirSubpasta(p.dataBase ? chaveDoMes(p.dataBase) : "Gaveta", pastaCliente);
  const pasta = await garantirSubpasta(nomeDePasta(p.titulo), pastaMes);
  await db().publicacao.update({ where: { id: publicacaoId }, data: { pastaDriveId: pasta } });
  return pasta;
}

// ---------- mídias ----------

async function midiaEditavel(usuario: Quem, midiaId: string) {
  const m = await db().midia.findFirst({ where: { id: midiaId, excluidoEm: null }, include: { variante: true } });
  if (!m || !(await publicacaoEditavel(usuario, m.publicacaoId))) return null;
  if (m.variante && STATUS_FINAIS.includes(m.variante.status)) return null;
  return m;
}

/** Move a mídia uma posição para trás (-1) ou para frente (+1) no seu grupo. */
export async function moverMidia(usuario: Quem, midiaId: string, direcao: number): Promise<Resultado> {
  const m = await midiaEditavel(usuario, midiaId);
  if (!m) return erro("Mídia não encontrada.");
  const grupo = await db().midia.findMany({
    where: { publicacaoId: m.publicacaoId, varianteId: m.varianteId, uso: m.uso, excluidoEm: null },
    orderBy: [{ ordem: "asc" }, { criadoEm: "asc" }],
  });
  const i = grupo.findIndex((x) => x.id === midiaId);
  const j = i + (direcao < 0 ? -1 : 1);
  if (j < 0 || j >= grupo.length) return ok();
  [grupo[i], grupo[j]] = [grupo[j], grupo[i]];
  await db().$transaction(grupo.map((x, ordem) => db().midia.update({ where: { id: x.id }, data: { ordem } })));
  return ok();
}

/** Tira a mídia da publicação (exclusão lógica; o arquivo continua no Drive). */
export async function removerMidia(usuario: Quem, midiaId: string): Promise<Resultado> {
  const m = await midiaEditavel(usuario, midiaId);
  if (!m) return erro("Mídia não encontrada.");
  await db().midia.update({ where: { id: midiaId }, data: { excluidoEm: new Date() } });
  return ok("Mídia removida.");
}

/** Para mostrar uma mídia: a pessoa precisa ver o cliente da publicação. */
export async function midiaVisivel(usuario: Quem, midiaId: string) {
  // Sem filtrar excluidoEm da mídia: versões já enviadas continuam mostrando o que foi aprovado
  return db().midia.findFirst({
    where: {
      id: midiaId,
      publicacao: {
        excluidoEm: null,
        cliente: {
          excluidoEm: null,
          ...(usuario.papel === "admin" ? {} : { usuarios: { some: { usuarioId: usuario.id } } }),
        },
      },
    },
  });
}
