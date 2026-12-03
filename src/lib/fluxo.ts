import type { StatusPauta, StatusVariante } from "@/generated/prisma/enums";

/**
 * Regras do fluxo de aprovação (sem banco: testáveis).
 * Decisões da etapa 6: ajuste na pauta volta para rascunho; a peça só vai para
 * o cliente com a pauta aprovada; cliente e equipe têm ações diferentes; cada
 * envio é uma versão; status geral calculado das redes.
 */

export type Lado = "equipe" | "cliente";

export type AcaoVariante =
  | "enviar"
  | "aprovar"
  | "aprovar_em_nome"
  | "ajuste"
  | "reprovar"
  | "standby"
  | "retomar"
  | "cancelar"
  | "gaveta"
  | "agendar"
  | "publicar"
  | "pedir_uso";

export type AcaoPauta = "enviar_pauta" | "aprovar_pauta" | "aprovar_pauta_em_nome" | "ajuste_pauta" | "reprovar_pauta";

export const ROTULO_STATUS_VARIANTE: Record<StatusVariante, string> = {
  em_producao: "Em produção",
  em_aprovacao: "Peça em aprovação",
  ajuste_solicitado: "Ajuste solicitado",
  aprovada: "Aprovada",
  publicada: "Publicada",
  standby: "Em stand by",
  gaveta: "Na gaveta",
  reprovada: "Reprovada",
  cancelada: "Cancelada",
};

export const ROTULO_STATUS_PAUTA: Record<StatusPauta, string> = {
  rascunho: "Rascunho",
  em_aprovacao: "Pauta em aprovação",
  aprovada: "Pauta aprovada",
  standby: "Em stand by",
  reprovada: "Pauta reprovada",
  cancelada: "Cancelada",
};

/** Verbo para o histórico ("Fulana aprovou"). */
export const ROTULO_ACAO: Record<string, string> = {
  enviar: "enviou para aprovação",
  aprovar: "aprovou",
  aprovar_em_nome: "registrou a aprovação em nome do cliente",
  ajuste: "pediu ajuste",
  reprovar: "reprovou",
  standby: "colocou em stand by",
  retomar: "retomou",
  cancelar: "cancelou",
  gaveta: "guardou na gaveta",
  agendar: "tirou da gaveta e agendou",
  publicar: "marcou como publicada",
  pedir_uso: "pediu para usar este conteúdo da gaveta",
  enviar_pauta: "enviou a pauta para aprovação",
  aprovar_pauta: "aprovou a pauta",
  aprovar_pauta_em_nome: "registrou a aprovação da pauta em nome do cliente",
  ajuste_pauta: "pediu ajuste na pauta",
  reprovar_pauta: "reprovou a pauta",
};

export const ROTULO_BOTAO: Record<AcaoVariante, string> = {
  enviar: "Enviar para aprovação",
  aprovar: "Aprovar",
  aprovar_em_nome: "Aprovar em nome do cliente",
  ajuste: "Pedir ajuste",
  reprovar: "Reprovar",
  standby: "Stand by",
  retomar: "Retomar",
  cancelar: "Cancelar",
  gaveta: "Guardar na gaveta",
  agendar: "Tirar da gaveta e agendar",
  publicar: "Marcar como publicada",
  pedir_uso: "Pedir para usar",
};

export const PRECISA_COMENTARIO = new Set<string>(["ajuste", "reprovar", "ajuste_pauta", "reprovar_pauta"]);

export const MEIOS = ["Call", "WhatsApp", "E-mail", "Reunião presencial", "Outro"];

const FINAIS: StatusVariante[] = ["publicada", "cancelada", "reprovada"];

export type ContextoVariante = {
  pautaAprovada: boolean;
  /** Há edições feitas depois do último envio */
  alteracoesNaoEnviadas: boolean;
  /** Já foi enviada ao menos uma vez */
  jaEnviada: boolean;
};

/** Ações possíveis para a peça de uma rede. */
export function acoesDaVariante(status: StatusVariante, lado: Lado, ctx: ContextoVariante): AcaoVariante[] {
  const a: AcaoVariante[] = [];
  if (lado === "equipe") {
    const reenvio = ["em_aprovacao", "aprovada", "gaveta"].includes(status) && ctx.alteracoesNaoEnviadas;
    if (ctx.pautaAprovada && (["em_producao", "ajuste_solicitado"].includes(status) || reenvio)) a.push("enviar");
    if (status === "em_aprovacao") a.push("aprovar_em_nome");
    if (status === "aprovada") a.push("publicar", "gaveta");
    if (status === "gaveta") a.push("agendar");
    if (["em_producao", "em_aprovacao", "ajuste_solicitado", "aprovada", "gaveta"].includes(status)) a.push("standby");
    if (status === "standby") a.push("retomar");
    if (!FINAIS.includes(status)) a.push("cancelar");
  } else {
    if (status === "em_aprovacao") a.push("aprovar", "ajuste", "reprovar");
    if (status === "aprovada") a.push("ajuste", "gaveta");
    if (status === "gaveta") a.push("pedir_uso");
    if (["em_aprovacao", "aprovada"].includes(status)) a.push("standby");
    if (status === "standby" && ctx.jaEnviada) a.push("retomar");
    if (["em_aprovacao", "aprovada", "gaveta", "standby"].includes(status) && ctx.jaEnviada) a.push("cancelar");
  }
  return a;
}

/** Status depois da ação. `anterior` é o status de antes do stand by. */
export function proximoStatus(
  status: StatusVariante,
  acao: AcaoVariante,
  extra: { gaveta: boolean; anterior?: StatusVariante | null; precisaAprovacao?: boolean },
): StatusVariante {
  switch (acao) {
    case "enviar":
      return "em_aprovacao";
    case "aprovar":
    case "aprovar_em_nome":
      return extra.gaveta ? "gaveta" : "aprovada";
    case "ajuste":
      return "ajuste_solicitado";
    case "reprovar":
      return "reprovada";
    case "standby":
      return "standby";
    case "retomar":
      return extra.anterior && extra.anterior !== "standby" ? extra.anterior : "em_producao";
    case "cancelar":
      return "cancelada";
    case "gaveta":
      return "gaveta";
    case "agendar":
      return extra.precisaAprovacao ? "em_aprovacao" : "aprovada";
    case "publicar":
      return "publicada";
    case "pedir_uso":
      return status;
  }
}

/** Ações possíveis na pauta. */
export function acoesDaPauta(status: StatusPauta, lado: Lado): AcaoPauta[] {
  if (lado === "equipe") {
    if (status === "rascunho") return ["enviar_pauta"];
    if (status === "em_aprovacao") return ["aprovar_pauta_em_nome"];
    return [];
  }
  return status === "em_aprovacao" ? ["aprovar_pauta", "ajuste_pauta", "reprovar_pauta"] : [];
}

export function proximoStatusPauta(acao: AcaoPauta): StatusPauta {
  switch (acao) {
    case "enviar_pauta":
      return "em_aprovacao";
    case "aprovar_pauta":
    case "aprovar_pauta_em_nome":
      return "aprovada";
    case "ajuste_pauta":
      return "rascunho";
    case "reprovar_pauta":
      return "reprovada";
  }
}

export type StatusGeral = { chave: string; rotulo: string; resumo: string | null };

/**
 * Status geral da publicação (calculado, nunca gravado).
 * Antes da pauta aprovada, é o status da pauta. Depois, pela ordem:
 * em aprovação → em ajuste → em produção → stand by → aprovada → publicada.
 * Redes reprovadas ou canceladas não contam, a não ser que sejam todas.
 */
export function statusGeral(statusPauta: StatusPauta, variantes: StatusVariante[]): StatusGeral {
  if (statusPauta !== "aprovada") return { chave: `pauta_${statusPauta}`, rotulo: ROTULO_STATUS_PAUTA[statusPauta], resumo: null };
  const ativas: StatusVariante[] = variantes.filter((s) => s !== "reprovada" && s !== "cancelada");
  if (ativas.length === 0) {
    const todas = variantes.length > 0 && variantes.every((s) => s === "reprovada");
    return todas
      ? { chave: "reprovada", rotulo: "Reprovada", resumo: null }
      : { chave: "cancelada", rotulo: "Cancelada", resumo: null };
  }
  const tem = (s: StatusVariante) => ativas.includes(s);
  const prontas = ativas.filter((s) => ["aprovada", "gaveta", "publicada"].includes(s)).length;
  const resumo = ativas.length > 1 && prontas > 0 && prontas < ativas.length ? `${prontas} de ${ativas.length} redes aprovadas` : null;
  if (tem("em_aprovacao")) return { chave: "em_aprovacao", rotulo: "Em aprovação", resumo };
  if (tem("ajuste_solicitado")) return { chave: "ajuste", rotulo: "Em ajuste", resumo };
  if (tem("em_producao")) return { chave: "em_producao", rotulo: "Em produção", resumo };
  if (tem("standby")) return { chave: "standby", rotulo: "Em stand by", resumo };
  if (ativas.every((s) => s === "publicada")) return { chave: "publicada", rotulo: "Publicada", resumo: null };
  if (ativas.every((s) => s === "gaveta")) return { chave: "gaveta", rotulo: "Na gaveta", resumo: null };
  return { chave: "aprovada", rotulo: "Aprovada", resumo };
}
