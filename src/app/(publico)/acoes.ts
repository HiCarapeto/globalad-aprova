"use server";

import { redirect } from "next/navigation";
import type { EstadoForm } from "@/componentes/formulario";
import { db } from "@/lib/db";
import {
  limiteLoginPorEmail,
  limiteLoginPorIp,
  limiteRedefinicaoPorEmail,
  limiteRedefinicaoPorIp,
} from "@/lib/limite";
import { conferirSenha, gastarTempoDeVerificacao, normalizarEmail } from "@/lib/seguranca";
import { criarSessao, ipDoVisitante } from "@/lib/sessao";
import { definirSenhaPorLink, pedirRedefinicao } from "@/lib/usuarios";

const MUITAS_TENTATIVAS = "Muitas tentativas seguidas. Espere 15 minutos e tente de novo.";
const DADOS_INCORRETOS = "E-mail ou senha incorretos.";

export async function entrar(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const email = normalizarEmail(String(form.get("email") ?? ""));
  const senha = String(form.get("senha") ?? "");
  const valores = { email };
  if (!email || !senha) return { erro: "Informe o e-mail e a senha.", valores };

  const ip = await ipDoVisitante();
  if (!limiteLoginPorIp.registrar(ip) || !limiteLoginPorEmail.registrar(email))
    return { erro: MUITAS_TENTATIVAS, valores };

  const usuario = await db().usuario.findUnique({ where: { email } });
  if (!usuario?.hashSenha) {
    await gastarTempoDeVerificacao(senha);
    return { erro: DADOS_INCORRETOS, valores };
  }
  if (!(await conferirSenha(usuario.hashSenha, senha))) return { erro: DADOS_INCORRETOS, valores };
  if (usuario.status !== "ativo")
    return { erro: "Este acesso está desativado. Fale com o atendimento da Global AD.", valores };

  limiteLoginPorEmail.zerar(email);
  await criarSessao(usuario.id);
  redirect("/");
}

export async function esqueciSenha(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const email = normalizarEmail(String(form.get("email") ?? ""));
  if (!email) return { erro: "Informe o seu e-mail." };
  const ip = await ipDoVisitante();
  // Mesmo bloqueado pelo limite, responde igual: não revela nada
  if (limiteRedefinicaoPorIp.registrar(ip) && limiteRedefinicaoPorEmail.registrar(email)) {
    await pedirRedefinicao(email);
  }
  return {
    sucesso:
      "Se houver uma conta ativa com este e-mail, enviamos um link para criar uma senha nova. Ele vale por 1 hora. Confira também a caixa de spam.",
  };
}

async function definirSenha(tipo: "convite" | "redefinicao", form: FormData): Promise<EstadoForm> {
  const resultado = await definirSenhaPorLink(
    String(form.get("token") ?? ""),
    tipo,
    String(form.get("senha") ?? ""),
    String(form.get("confirmacao") ?? ""),
  );
  if (!resultado.ok) return { erro: resultado.erro };
  await criarSessao(resultado.usuarioId);
  redirect("/");
}

export async function aceitarConvite(_: EstadoForm, form: FormData) {
  return definirSenha("convite", form);
}

export async function redefinirSenha(_: EstadoForm, form: FormData) {
  return definirSenha("redefinicao", form);
}
