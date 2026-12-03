import type { Prisma, StatusVariante, Usuario } from "@/generated/prisma/client";
import { deCampoLocal, formatarDataHora } from "@/lib/datas";
import { db } from "@/lib/db";
import { enviarEmail, FalhaNoEnvio } from "@/lib/email/enviar";
import { emailDeAviso } from "@/lib/email/modelos";
import { env } from "@/lib/env";
import {
  acoesDaPauta,
  acoesDaVariante,
  MEIOS,
  PRECISA_COMENTARIO,
  proximoStatus,
  proximoStatusPauta,
  ROTULO_ACAO,
  type AcaoPauta,
  type AcaoVariante,
  type Lado,
} from "@/lib/fluxo";
import { ROTULO_REDE } from "@/lib/regras-clientes";
import type { Resultado } from "@/lib/usuarios";

type Quem = Pick<Usuario, "id" | "papel" | "nome">;
type Tx = Prisma.TransactionClient;

const erro = (mensagem: string): Resultado => ({ ok: false, erro: mensagem });

export const lado = (u: Pick<Usuario, "papel">): Lado => (u.papel === "cliente" ? "cliente" : "equipe");

// ---------------------------------------------------------------------------
// Acesso
// ---------------------------------------------------------------------------

/** Publicação com cliente, se a pessoa pode vê-la (equipe: clientes atribuídos; admin: todos). */
async function publicacaoVisivel(usuario: Quem, id: string) {
  return db().publicacao.findFirst({
    where: {
      id,
      excluidoEm: null,
      cliente: {
        excluidoEm: null,
        ...(usuario.papel === "admin" ? {} : { usuarios: { some: { usuarioId: usuario.id } } }),
      },
    },
    include: { cliente: true },
  });
}

/** Só o aprovador do cliente decide; os outros usuários do cliente só leem. */
export function ehAprovador(usuario: Pick<Usuario, "id" | "papel">, cliente: { aprovadorId: string | null }) {
  return usuario.papel === "cliente" && cliente.aprovadorId === usuario.id;
}

// ---------------------------------------------------------------------------
// Versões
// ---------------------------------------------------------------------------

type MidiaRetrato = { id: string; driveId: string; tipo: "imagem" | "video"; nome: string };

/** A peça como o cliente vai ver: herança do Modelo aplicada e mídias na ordem. */
async function retratoAtual(tx: Tx | ReturnType<typeof db>, varianteId: string) {
  const v = await tx.variante.findUniqueOrThrow({ where: { id: varianteId }, include: { publicacao: true } });
  const midias = await tx.midia.findMany({
    where: { publicacaoId: v.publicacaoId, excluidoEm: null, OR: [{ varianteId: v.id }, { varianteId: null }] },
    orderBy: [{ ordem: "asc" }, { criadoEm: "asc" }],
  });
  const proprias = midias.filter((m) => m.varianteId === v.id && m.uso === "peca");
  const usadas = proprias.length ? proprias : midias.filter((m) => !m.varianteId && m.uso === "peca");
  const capa = midias.find((m) => m.varianteId === v.id && m.uso === "capa");
  const ret = (m: (typeof midias)[number]): MidiaRetrato => ({ id: m.id, driveId: m.driveId, tipo: m.tipo, nome: m.nome });
  return {
    formato: v.formato,
    titulo: v.titulo,
    legenda: v.legenda ?? v.publicacao.legendaModelo,
    subtitulo: v.subtitulo,
    dataPublicacao: v.dataPublicacao ?? v.publicacao.dataBase,
    cta: v.cta,
    link: v.link,
    enqueteOpcoes: v.enqueteOpcoes,
    enqueteDias: v.enqueteDias,
    impulsionar: v.impulsionar,
    impulsoValor: v.impulsoValor,
    impulsoDias: v.impulsoDias,
    linkDrive: v.linkDrive,
    midias: usadas.map(ret),
    capa: capa ? ret(capa) : null,
  };
}

type Retrato = Awaited<ReturnType<typeof retratoAtual>>;

function chaveDoRetrato(r: Partial<Retrato>) {
  return JSON.stringify([
    r.formato,
    r.titulo ?? null,
    r.legenda ?? "",
    r.subtitulo ?? null,
    r.dataPublicacao ? new Date(r.dataPublicacao).toISOString() : null,
    r.cta ?? null,
    r.link ?? null,
    r.enqueteOpcoes ?? [],
    r.enqueteDias ?? null,
    r.impulsionar ?? false,
    r.impulsoValor ? String(r.impulsoValor) : null,
    r.impulsoDias ?? null,
    r.linkDrive ?? null,
    ((r.midias as MidiaRetrato[] | undefined) ?? []).map((m) => m.id),
    (r.capa as MidiaRetrato | null | undefined)?.id ?? null,
  ]);
}

export function ultimaVersao(varianteId: string) {
  return db().versao.findFirst({ where: { varianteId }, orderBy: { numero: "desc" } });
}

/** A peça mudou desde o último envio? (O cliente continua vendo a versão enviada.) */
export async function temAlteracoesNaoEnviadas(varianteId: string): Promise<boolean> {
  const ultima = await ultimaVersao(varianteId);
  if (!ultima) return false;
  const atual = await retratoAtual(db(), varianteId);
  return chaveDoRetrato(atual) !== chaveDoRetrato(ultima as unknown as Partial<Retrato>);
}

async function criarVersao(tx: Tx, varianteId: string, autorId: string): Promise<number> {
  const r = await retratoAtual(tx, varianteId);
  const ultima = await tx.versao.findFirst({ where: { varianteId }, orderBy: { numero: "desc" } });
  const numero = (ultima?.numero ?? 0) + 1;
  await tx.versao.create({
    data: {
      varianteId,
      numero,
      formato: r.formato,
      titulo: r.titulo,
      legenda: r.legenda,
      subtitulo: r.subtitulo,
      dataPublicacao: r.dataPublicacao,
      cta: r.cta,
      link: r.link,
      enqueteOpcoes: r.enqueteOpcoes,
      enqueteDias: r.enqueteDias,
      impulsionar: r.impulsionar,
      impulsoValor: r.impulsoValor,
      impulsoDias: r.impulsoDias,
      linkDrive: r.linkDrive,
      midias: r.midias as unknown as Prisma.InputJsonValue,
      capa: (r.capa ?? undefined) as unknown as Prisma.InputJsonValue | undefined,
      enviadaPorId: autorId,
    },
  });
  await tx.variante.update({ where: { id: varianteId }, data: { versaoAtual: numero } });
  return numero;
}

// ---------------------------------------------------------------------------
// Avisos (e-mail e notificação no app)
// ---------------------------------------------------------------------------

type Aviso = { eventoId: string; texto: string };
type Lote = {
  publicacaoId: string;
  titulo: string;
  cliente: { nome: string; aprovadorId: string | null; responsavelId: string | null };
  responsavelPublicacaoId: string | null;
  autor: Quem;
  emNome: boolean;
  avisos: Aviso[];
};

/** Quem é avisado: envio e "em nome" → aprovador; decisão do cliente → responsável. */
async function destinatarios(lote: Lote): Promise<{ id: string; nome: string; email: string; papel: string }[]> {
  const ids: string[] = [];
  if (lote.autor.papel !== "cliente") {
    if (lote.cliente.aprovadorId) ids.push(lote.cliente.aprovadorId);
  } else {
    const resp = lote.responsavelPublicacaoId ?? lote.cliente.responsavelId;
    if (resp) ids.push(resp);
    else {
      const admins = await db().usuario.findMany({ where: { papel: "admin", status: "ativo" }, select: { id: true } });
      ids.push(...admins.map((a) => a.id));
    }
  }
  const pessoas = await db().usuario.findMany({
    where: { id: { in: ids.filter((i) => i !== lote.autor.id) }, status: "ativo" },
    select: { id: true, nome: true, email: true, papel: true },
  });
  return pessoas;
}

/** Grava as notificações e manda um e-mail por pessoa com tudo o que aconteceu no lote. */
async function avisar(lote: Lote) {
  if (lote.avisos.length === 0) return;
  // Ações internas da equipe (publicar, gaveta, stand by…) não geram aviso
  const pessoas = await destinatarios(lote);
  for (const p of pessoas) {
    const notificacoes = await db().$transaction(
      lote.avisos.map((a) => db().notificacao.create({ data: { destinatarioId: p.id, eventoId: a.eventoId } })),
    );
    const paraCliente = p.papel === "cliente";
    const link = `${env().APP_URL}${paraCliente ? "/p/" : "/publicacoes/"}${lote.publicacaoId}`;
    const assunto = paraCliente
      ? lote.emNome
        ? `Aprovação registrada em seu nome: ${lote.titulo}`
        : `Para aprovar: ${lote.titulo}`
      : `${lote.cliente.nome} respondeu: ${lote.titulo}`;
    const abertura = paraCliente
      ? lote.emNome
        ? `${lote.autor.nome}, da Global AD, registrou no Aprova a aprovação que você deu por outro meio:`
        : `A Global AD enviou para a sua aprovação, no Aprova, “${lote.titulo}”:`
      : `${lote.autor.nome} (${lote.cliente.nome}) respondeu sobre “${lote.titulo}”:`;
    try {
      await enviarEmail(
        emailDeAviso({
          nome: p.nome,
          para: p.email,
          assunto,
          abertura,
          itens: lote.avisos.map((a) => a.texto),
          link,
          rotuloBotao: paraCliente && !lote.emNome ? "Ver e aprovar" : "Abrir no Aprova",
        }),
      );
      await db().notificacao.updateMany({
        where: { id: { in: notificacoes.map((n) => n.id) } },
        data: { emailEnviadoEm: new Date() },
      });
    } catch (e) {
      if (!(e instanceof FalhaNoEnvio)) throw e;
    }
  }
}

const GERA_AVISO = new Set<string>([
  "enviar",
  "agendar",
  "aprovar_em_nome",
  "enviar_pauta",
  "aprovar_pauta_em_nome",
  "aprovar",
  "ajuste",
  "reprovar",
  "standby",
  "retomar",
  "cancelar",
  "gaveta",
  "pedir_uso",
  "aprovar_pauta",
  "ajuste_pauta",
  "reprovar_pauta",
]);

// ---------------------------------------------------------------------------
// Ações
// ---------------------------------------------------------------------------

export type DadosAcao = {
  comentario?: string;
  /** Aprovar em nome: meio e data/hora (campo datetime-local) */
  meio?: string;
  dataInformada?: string;
  midiaProvaId?: string;
  /** Agendar saindo da gaveta */
  data?: string;
  precisaAprovacao?: boolean;
};

type Preparo = {
  publicacao: NonNullable<Awaited<ReturnType<typeof publicacaoVisivel>>>;
  lado: Lado;
};

async function preparar(usuario: Quem, publicacaoId: string): Promise<Preparo | string> {
  const publicacao = await publicacaoVisivel(usuario, publicacaoId);
  if (!publicacao) return "Publicação não encontrada.";
  const l = lado(usuario);
  if (l === "cliente" && !ehAprovador(usuario, publicacao.cliente))
    return "Só o aprovador do cliente pode decidir. Você pode acompanhar, mas não aprovar.";
  return { publicacao, lado: l };
}

function validarComentarioEDados(acao: string, dados: DadosAcao): string | { dataInformada?: Date } {
  const comentario = dados.comentario?.trim() ?? "";
  if (PRECISA_COMENTARIO.has(acao) && !comentario) return "Escreva um comentário: conte o que precisa mudar ou por que reprovou.";
  if (comentario.length > 3000) return "O comentário pode ter até 3.000 caracteres.";
  if (acao === "aprovar_em_nome" || acao === "aprovar_pauta_em_nome") {
    if (!dados.meio || !MEIOS.includes(dados.meio)) return "Escolha por qual meio o cliente aprovou.";
    const quando = deCampoLocal(dados.dataInformada ?? "");
    if (!quando) return "Informe a data e a hora em que o cliente aprovou.";
    if (quando.getTime() > Date.now() + 5 * 60_000) return "A data da aprovação não pode estar no futuro.";
    return { dataInformada: quando };
  }
  return {};
}

async function conferirProva(publicacaoId: string, midiaProvaId?: string): Promise<string | null> {
  if (!midiaProvaId) return null;
  const m = await db().midia.findFirst({ where: { id: midiaProvaId, publicacaoId, uso: "prova" } });
  return m ? m.id : null;
}

/** Ação numa ou mais redes da mesma publicação (um e-mail só para o lote). */
export async function executarNasRedes(
  usuario: Quem,
  publicacaoId: string,
  itens: { varianteId: string; acao: AcaoVariante }[],
  dados: DadosAcao = {},
): Promise<Resultado> {
  const preparo = await preparar(usuario, publicacaoId);
  if (typeof preparo === "string") return erro(preparo);
  const { publicacao, lado: l } = preparo;
  if (itens.length === 0) return erro("Nada para fazer aqui.");

  const lote: Lote = {
    publicacaoId,
    titulo: publicacao.titulo,
    cliente: publicacao.cliente,
    responsavelPublicacaoId: publicacao.responsavelId,
    autor: usuario,
    emNome: itens.some((i) => i.acao === "aprovar_em_nome"),
    avisos: [],
  };

  for (const { varianteId, acao } of itens) {
    const v = await db().variante.findFirst({ where: { id: varianteId, publicacaoId, excluidoEm: null } });
    if (!v) return erro("Rede não encontrada.");
    const ultima = await ultimaVersao(v.id);
    const ctx = {
      pautaAprovada: publicacao.statusPauta === "aprovada",
      alteracoesNaoEnviadas: ultima ? await temAlteracoesNaoEnviadas(v.id) : false,
      jaEnviada: Boolean(ultima),
    };
    if (!acoesDaVariante(v.status, l, ctx).includes(acao))
      return erro(`Não dá para “${ROTULO_ACAO[acao] ?? acao}” em ${ROTULO_REDE[v.rede]} agora.`);
    const validado = validarComentarioEDados(acao, dados);
    if (typeof validado === "string") return erro(validado);

    let dataAgendada: Date | null = null;
    if (acao === "agendar") {
      dataAgendada = deCampoLocal(dados.data ?? "");
      if (!dataAgendada) return erro("Escolha a nova data e hora de publicação.");
    }
    let anterior: StatusVariante | null = null;
    if (acao === "retomar") {
      const ev = await db().evento.findFirst({
        where: { varianteId: v.id, statusNovo: "standby" },
        orderBy: { criadoEm: "desc" },
      });
      anterior = (ev?.statusAnterior as StatusVariante | null) ?? null;
    }
    const novo = proximoStatus(v.status, acao, {
      gaveta: publicacao.gaveta && !v.dataPublicacao && !dataAgendada,
      anterior,
      precisaAprovacao: dados.precisaAprovacao,
    });
    const midiaProvaId = acao === "aprovar_em_nome" ? await conferirProva(publicacaoId, dados.midiaProvaId) : null;

    const evento = await db().$transaction(async (tx) => {
      if (dataAgendada) await tx.variante.update({ where: { id: v.id }, data: { dataPublicacao: dataAgendada } });
      let versao = ultima?.numero ?? null;
      if (acao === "enviar" || (acao === "agendar" && dados.precisaAprovacao)) versao = await criarVersao(tx, v.id, usuario.id);
      if (novo !== v.status) await tx.variante.update({ where: { id: v.id }, data: { status: novo } });
      return tx.evento.create({
        data: {
          publicacaoId,
          varianteId: v.id,
          acao,
          statusAnterior: v.status,
          statusNovo: novo,
          comentario: dados.comentario?.trim() || (dataAgendada ? `Nova data: ${formatarDataHora(dataAgendada)}` : null),
          versao,
          autorId: usuario.id,
          papelAutor: usuario.papel,
          emNomeDoCliente: acao === "aprovar_em_nome",
          meio: acao === "aprovar_em_nome" ? dados.meio : null,
          dataInformada: typeof validado === "object" ? (validado.dataInformada ?? null) : null,
          midiaProvaId,
        },
      });
    });

    const geraAviso = GERA_AVISO.has(acao) && (l === "cliente" || ["enviar", "aprovar_em_nome"].includes(acao) || (acao === "agendar" && dados.precisaAprovacao));
    if (geraAviso)
      lote.avisos.push({
        eventoId: evento.id,
        texto: `${ROTULO_REDE[v.rede]}: ${ROTULO_ACAO[acao]}${evento.versao && acao === "enviar" ? ` (versão ${evento.versao})` : ""}${evento.comentario ? ` — “${evento.comentario}”` : ""}`,
      });
  }

  await avisar(lote);
  return { ok: true, aviso: itens.length > 1 ? `${itens.length} redes atualizadas.` : "Pronto." };
}

/** Ação na pauta. */
export async function executarNaPauta(usuario: Quem, publicacaoId: string, acao: AcaoPauta, dados: DadosAcao = {}): Promise<Resultado> {
  const preparo = await preparar(usuario, publicacaoId);
  if (typeof preparo === "string") return erro(preparo);
  const { publicacao, lado: l } = preparo;
  if (!acoesDaPauta(publicacao.statusPauta, l).includes(acao)) return erro("Esta ação não vale para a pauta agora.");
  const validado = validarComentarioEDados(acao, dados);
  if (typeof validado === "string") return erro(validado);
  if (acao === "enviar_pauta") {
    const redes = await db().variante.count({ where: { publicacaoId, excluidoEm: null } });
    if (!redes) return erro("Inclua pelo menos uma rede antes de enviar.");
  }
  const novo = proximoStatusPauta(acao);
  const midiaProvaId = acao === "aprovar_pauta_em_nome" ? await conferirProva(publicacaoId, dados.midiaProvaId) : null;
  const evento = await db().$transaction(async (tx) => {
    await tx.publicacao.update({ where: { id: publicacaoId }, data: { statusPauta: novo } });
    return tx.evento.create({
      data: {
        publicacaoId,
        acao,
        statusAnterior: publicacao.statusPauta,
        statusNovo: novo,
        comentario: dados.comentario?.trim() || null,
        autorId: usuario.id,
        papelAutor: usuario.papel,
        emNomeDoCliente: acao === "aprovar_pauta_em_nome",
        meio: acao === "aprovar_pauta_em_nome" ? dados.meio : null,
        dataInformada: typeof validado === "object" ? (validado.dataInformada ?? null) : null,
        midiaProvaId,
      },
    });
  });
  await avisar({
    publicacaoId,
    titulo: publicacao.titulo,
    cliente: publicacao.cliente,
    responsavelPublicacaoId: publicacao.responsavelId,
    autor: usuario,
    emNome: acao === "aprovar_pauta_em_nome",
    avisos: [{ eventoId: evento.id, texto: `Pauta: ${ROTULO_ACAO[acao]}${evento.comentario ? ` — “${evento.comentario}”` : ""}` }],
  });
  return { ok: true, aviso: "Pronto." };
}

/** Redes que a equipe pode enviar agora (nunca enviadas, em ajuste, ou com alterações). */
export async function redesProntasParaEnvio(publicacaoId: string): Promise<string[]> {
  const p = await db().publicacao.findUnique({ where: { id: publicacaoId }, select: { statusPauta: true } });
  if (p?.statusPauta !== "aprovada") return [];
  const variantes = await db().variante.findMany({ where: { publicacaoId, excluidoEm: null } });
  const prontas: string[] = [];
  for (const v of variantes) {
    const ultima = await ultimaVersao(v.id);
    const ctx = {
      pautaAprovada: true,
      alteracoesNaoEnviadas: ultima ? await temAlteracoesNaoEnviadas(v.id) : false,
      jaEnviada: Boolean(ultima),
    };
    if (acoesDaVariante(v.status, "equipe", ctx).includes("enviar")) prontas.push(v.id);
  }
  return prontas;
}

/** Equipe: envia a pauta (se rascunho) ou todas as redes prontas para envio. */
export async function enviarParaAprovacao(usuario: Quem, publicacaoId: string): Promise<Resultado> {
  const p = await publicacaoVisivel(usuario, publicacaoId);
  if (!p || usuario.papel === "cliente") return erro("Publicação não encontrada.");
  if (!p.cliente.aprovadorId) return erro(`${p.cliente.nome} não tem aprovador. Defina o aprovador na tela de clientes antes de enviar.`);
  if (p.statusPauta === "rascunho") {
    const r = await executarNaPauta(usuario, publicacaoId, "enviar_pauta");
    return r.ok ? { ok: true, aviso: "Pauta enviada para o cliente aprovar." } : r;
  }
  if (p.statusPauta !== "aprovada") return erro("A pauta precisa estar aprovada para enviar as peças.");
  const prontas = (await redesProntasParaEnvio(publicacaoId)).map((varianteId) => ({ varianteId, acao: "enviar" as const }));
  if (!prontas.length) return erro("Nenhuma rede pronta para enviar (todas já estão com o cliente ou sem alterações).");
  const r = await executarNasRedes(usuario, publicacaoId, prontas);
  return r.ok ? { ok: true, aviso: `${prontas.length} rede(s) enviada(s) para aprovação.` } : r;
}

/** Cliente: aprova todas as redes em aprovação de uma vez. */
export async function aprovarTudo(usuario: Quem, publicacaoId: string): Promise<Resultado> {
  const variantes = await db().variante.findMany({ where: { publicacaoId, excluidoEm: null, status: "em_aprovacao" } });
  if (!variantes.length) return erro("Não há redes esperando aprovação.");
  const r = await executarNasRedes(usuario, publicacaoId, variantes.map((v) => ({ varianteId: v.id, acao: "aprovar" as const })));
  return r.ok ? { ok: true, aviso: `${variantes.length} rede(s) aprovada(s). A Global AD foi avisada.` } : r;
}
