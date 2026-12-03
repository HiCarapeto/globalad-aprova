"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { EstadoForm } from "@/componentes/formulario";
import {
  atualizarCliente,
  criarCliente,
  criarPastaDoCliente,
  excluirCliente,
  restaurarCliente,
} from "@/lib/clientes";
import type { Entrada } from "@/lib/regras-clientes";
import { exigirUsuario } from "@/lib/sessao";
import type { Resultado } from "@/lib/usuarios";

function entrada(form: FormData): Entrada {
  const e: Entrada = {};
  for (const campo of ["nome", "arroba", "segmento", "cor", "site", "cidade", "aprovadorId", "responsavelId"])
    e[campo] = String(form.get(campo) ?? "");
  e.redes = form.getAll("redes").map(String);
  return e;
}

function valores(form: FormData): Record<string, string> {
  const v: Record<string, string> = {};
  for (const [k, val] of form.entries()) if (typeof val === "string" && !k.startsWith("$")) v[k] = val;
  v.redes = form.getAll("redes").map(String).join(",");
  return v;
}

function paraEstado(r: Resultado, form?: FormData): EstadoForm {
  revalidatePath("/clientes");
  revalidatePath("/");
  return r.ok ? { sucesso: r.aviso } : { erro: r.erro, valores: form ? valores(form) : undefined };
}

export async function acaoCriarCliente(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  await exigirUsuario(["admin"]);
  const r = await criarCliente(entrada(form));
  if (!r.ok) return paraEstado(r, form);
  revalidatePath("/clientes");
  redirect(`/clientes/${r.id}?aviso=${encodeURIComponent(r.aviso ?? "")}`);
}

export async function acaoSalvarCliente(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  await exigirUsuario(["admin"]);
  return paraEstado(await atualizarCliente(String(form.get("id") ?? ""), entrada(form)), form);
}

/** Criar pasta no Drive, mover para a lixeira ou restaurar (um formulário por cliente). */
export async function acaoOperacaoCliente(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  await exigirUsuario(["admin"]);
  const id = String(form.get("id") ?? "");
  switch (String(form.get("operacao") ?? "")) {
    case "criar-pasta":
      return paraEstado(await criarPastaDoCliente(id));
    case "restaurar":
      return paraEstado(await restaurarCliente(id));
    case "excluir": {
      const r = await excluirCliente(id);
      if (!r.ok) return paraEstado(r);
      revalidatePath("/clientes");
      revalidatePath("/");
      redirect("/clientes");
    }
    default:
      return { erro: "Operação desconhecida." };
  }
}
