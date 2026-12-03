"use server";

import { revalidatePath } from "next/cache";
import type { EstadoForm } from "@/componentes/formulario";
import { aprovarTudo, enviarParaAprovacao, executarNaPauta, executarNasRedes, type DadosAcao } from "@/lib/aprovacao";
import type { AcaoPauta, AcaoVariante } from "@/lib/fluxo";
import { exigirUsuario } from "@/lib/sessao";
import type { Resultado } from "@/lib/usuarios";

const t = (f: FormData, k: string) => String(f.get(k) ?? "");

function dadosDe(f: FormData): DadosAcao {
  return {
    comentario: t(f, "comentario"),
    meio: t(f, "meio") || undefined,
    dataInformada: t(f, "dataInformada") || undefined,
    midiaProvaId: t(f, "midiaProvaId") || undefined,
    data: t(f, "data") || undefined,
    precisaAprovacao: f.get("precisaAprovacao") === "on",
  };
}

function estado(r: Resultado, publicacaoId: string): EstadoForm {
  revalidatePath("/", "layout");
  void publicacaoId;
  return r.ok ? { sucesso: r.aviso } : { erro: r.erro };
}

/** Uma ação na peça de uma rede (equipe ou cliente). */
export async function acaoNaRede(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const usuario = await exigirUsuario();
  const publicacaoId = t(f, "publicacaoId");
  const r = await executarNasRedes(
    usuario,
    publicacaoId,
    [{ varianteId: t(f, "varianteId"), acao: t(f, "acao") as AcaoVariante }],
    dadosDe(f),
  );
  return estado(r, publicacaoId);
}

/** Uma ação na pauta. */
export async function acaoNaPauta(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const usuario = await exigirUsuario();
  const publicacaoId = t(f, "publicacaoId");
  return estado(await executarNaPauta(usuario, publicacaoId, t(f, "acao") as AcaoPauta, dadosDe(f)), publicacaoId);
}

/** Equipe: enviar a pauta ou todas as redes prontas. */
export async function acaoEnviarTudo(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const usuario = await exigirUsuario(["admin", "equipe"]);
  const publicacaoId = t(f, "publicacaoId");
  return estado(await enviarParaAprovacao(usuario, publicacaoId), publicacaoId);
}

/** Cliente: aprovar todas as redes em aprovação. */
export async function acaoAprovarTudo(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const usuario = await exigirUsuario(["cliente"]);
  const publicacaoId = t(f, "publicacaoId");
  return estado(await aprovarTudo(usuario, publicacaoId), publicacaoId);
}
