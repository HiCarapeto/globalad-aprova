"use server";

import { revalidatePath } from "next/cache";
import type { EstadoForm } from "@/componentes/formulario";
import { exigirUsuario } from "@/lib/sessao";
import {
  atualizarUsuario,
  convidarUsuario,
  desativarUsuario,
  reativarUsuario,
  reenviarConvite,
  type Resultado,
} from "@/lib/usuarios";

function paraEstado(r: Resultado, valores?: Record<string, string>): EstadoForm {
  revalidatePath("/usuarios");
  return r.ok ? { sucesso: r.aviso } : { erro: r.erro, valores };
}

const texto = (form: FormData, campo: string) => String(form.get(campo) ?? "");

export async function acaoConvidar(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  await exigirUsuario(["admin"]);
  const valores = { nome: texto(form, "nome"), email: texto(form, "email"), papel: texto(form, "papel") };
  const r = await convidarUsuario(valores);
  return paraEstado(r, r.ok ? undefined : valores);
}

export async function acaoAtualizar(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const autor = await exigirUsuario(["admin"]);
  return paraEstado(
    await atualizarUsuario(texto(form, "id"), { nome: texto(form, "nome"), papel: texto(form, "papel") }, autor.id),
  );
}

export async function acaoReenviar(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  await exigirUsuario(["admin"]);
  return paraEstado(await reenviarConvite(texto(form, "id")));
}

export async function acaoDesativar(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const autor = await exigirUsuario(["admin"]);
  return paraEstado(await desativarUsuario(texto(form, "id"), autor.id));
}

export async function acaoReativar(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  await exigirUsuario(["admin"]);
  return paraEstado(await reativarUsuario(texto(form, "id")));
}
