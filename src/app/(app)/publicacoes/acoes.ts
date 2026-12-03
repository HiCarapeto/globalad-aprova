"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { EstadoForm } from "@/componentes/formulario";
import {
  criarPublicacao,
  duplicarPublicacao,
  excluirPublicacao,
  incluirRede,
  moverMidia,
  removerMidia,
  removerRede,
  restaurarPublicacao,
  salvarModelo,
  salvarPauta,
  salvarVariante,
} from "@/lib/publicacoes";
import type { Entrada } from "@/lib/regras-clientes";
import { exigirUsuario } from "@/lib/sessao";
import type { Resultado } from "@/lib/usuarios";

/** FormData → Entrada (campos repetidos viram lista). */
function entradaDe(form: FormData): Entrada {
  const e: Entrada = {};
  for (const chave of new Set(form.keys())) {
    if (chave.startsWith("$")) continue;
    const valores = form.getAll(chave).map(String);
    e[chave] = valores.length > 1 || chave === "redes" ? valores : valores[0];
  }
  return e;
}

function valores(form: FormData): Record<string, string> {
  const v: Record<string, string> = {};
  for (const chave of new Set(form.keys())) if (!chave.startsWith("$")) v[chave] = form.getAll(chave).map(String).join(",");
  return v;
}

const equipe = () => exigirUsuario(["admin", "equipe"]);

function paraEstado(r: Resultado, form: FormData, caminho?: string): EstadoForm {
  if (caminho) revalidatePath(caminho);
  revalidatePath("/publicacoes");
  return r.ok ? { sucesso: r.aviso } : { erro: r.erro, valores: valores(form) };
}

export async function acaoCriarPublicacao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const usuario = await equipe();
  const r = await criarPublicacao(usuario, entradaDe(form));
  if (!r.ok) return paraEstado(r, form);
  revalidatePath("/publicacoes");
  redirect(`/publicacoes/${r.id}?aba=modelo`);
}

export async function acaoSalvarPauta(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const usuario = await equipe();
  const id = String(form.get("id") ?? "");
  return paraEstado(await salvarPauta(usuario, id, entradaDe(form)), form, `/publicacoes/${id}`);
}

export async function acaoSalvarModelo(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const usuario = await equipe();
  const id = String(form.get("id") ?? "");
  return paraEstado(await salvarModelo(usuario, id, entradaDe(form)), form, `/publicacoes/${id}`);
}

export async function acaoSalvarVariante(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const usuario = await equipe();
  const id = String(form.get("publicacaoId") ?? "");
  return paraEstado(await salvarVariante(usuario, String(form.get("id") ?? ""), entradaDe(form)), form, `/publicacoes/${id}`);
}

export async function acaoIncluirRede(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const usuario = await equipe();
  const id = String(form.get("id") ?? "");
  const rede = String(form.get("rede") ?? "");
  const r = await incluirRede(usuario, id, rede);
  if (!r.ok) return paraEstado(r, form);
  revalidatePath(`/publicacoes/${id}`);
  redirect(`/publicacoes/${id}?aba=${rede}`);
}

/** Duplicar, mover para a lixeira, restaurar ou tirar uma rede. */
export async function acaoOperacaoPublicacao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const usuario = await equipe();
  const id = String(form.get("id") ?? "");
  switch (String(form.get("operacao") ?? "")) {
    case "duplicar": {
      const r = await duplicarPublicacao(usuario, id);
      if (!r.ok) return paraEstado(r, form);
      revalidatePath("/publicacoes");
      redirect(`/publicacoes/${r.id}`);
    }
    case "excluir": {
      const r = await excluirPublicacao(usuario, id);
      if (!r.ok) return paraEstado(r, form);
      revalidatePath("/publicacoes");
      redirect("/publicacoes");
    }
    case "restaurar":
      return paraEstado(await restaurarPublicacao(usuario, id), form, "/publicacoes/lixeira");
    default:
      return { erro: "Operação desconhecida." };
  }
}

export async function acaoRemoverRede(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const usuario = await equipe();
  const publicacaoId = String(form.get("publicacaoId") ?? "");
  const r = await removerRede(usuario, String(form.get("id") ?? ""));
  if (!r.ok) return paraEstado(r, form);
  revalidatePath(`/publicacoes/${publicacaoId}`);
  redirect(`/publicacoes/${publicacaoId}?aba=modelo`);
}

/** Mover ou remover uma mídia. */
export async function acaoMidia(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const usuario = await equipe();
  const id = String(form.get("id") ?? "");
  const operacao = String(form.get("operacao") ?? "");
  const r =
    operacao === "remover"
      ? await removerMidia(usuario, id)
      : await moverMidia(usuario, id, operacao === "antes" ? -1 : 1);
  revalidatePath("/publicacoes", "layout");
  return r.ok ? {} : { erro: r.erro };
}
