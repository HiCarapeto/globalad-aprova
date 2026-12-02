"use server";

import { redirect } from "next/navigation";
import { encerrarSessaoAtual, encerrarTodasAsSessoes, exigirUsuario } from "@/lib/sessao";

export async function sair() {
  await encerrarSessaoAtual();
  redirect("/entrar");
}

export async function sairDeTodos() {
  const usuario = await exigirUsuario();
  await encerrarTodasAsSessoes(usuario.id);
  await encerrarSessaoAtual();
  redirect("/entrar");
}
