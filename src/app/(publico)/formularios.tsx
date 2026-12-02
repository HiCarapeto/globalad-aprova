"use client";

import Link from "next/link";
import { useActionState } from "react";
import { BotaoEnviar, Mensagem, type EstadoForm } from "@/componentes/formulario";
import { aceitarConvite, entrar, esqueciSenha, redefinirSenha } from "./acoes";

const vazio: EstadoForm = {};

export function FormEntrar() {
  const [estado, acao] = useActionState(entrar, vazio);
  return (
    <form action={acao} className="form">
      <Mensagem erro={estado.erro} />
      <label className="campo">
        <span>E-mail</span>
        <input
          className="inp"
          type="email"
          name="email"
          autoComplete="email"
          required
          defaultValue={estado.valores?.email}
          autoFocus
        />
      </label>
      <label className="campo">
        <span>Senha</span>
        <input className="inp" type="password" name="senha" autoComplete="current-password" required />
      </label>
      <BotaoEnviar pendente="Entrando…">Entrar</BotaoEnviar>
      <p className="rodape-form">
        <Link href="/esqueci-senha">Esqueci minha senha</Link>
      </p>
    </form>
  );
}

export function FormEsqueciSenha() {
  const [estado, acao] = useActionState(esqueciSenha, vazio);
  return (
    <form action={acao} className="form">
      <Mensagem erro={estado.erro} sucesso={estado.sucesso} />
      {!estado.sucesso && (
        <>
          <label className="campo">
            <span>E-mail</span>
            <input className="inp" type="email" name="email" autoComplete="email" required autoFocus />
          </label>
          <BotaoEnviar pendente="Enviando…">Enviar link</BotaoEnviar>
        </>
      )}
      <p className="rodape-form">
        <Link href="/entrar">Voltar para o login</Link>
      </p>
    </form>
  );
}

export function FormNovaSenha({
  token,
  tipo,
  email,
}: {
  token: string;
  tipo: "convite" | "redefinicao";
  email: string;
}) {
  const [estado, acao] = useActionState(tipo === "convite" ? aceitarConvite : redefinirSenha, vazio);
  return (
    <form action={acao} className="form">
      <Mensagem erro={estado.erro} />
      <input type="hidden" name="token" value={token} />
      {/* Ajuda o gerenciador de senhas a guardar com o e-mail certo */}
      <input type="email" name="email" value={email} autoComplete="username" readOnly hidden />
      <label className="campo">
        <span>Nova senha</span>
        <input
          className="inp"
          type="password"
          name="senha"
          autoComplete="new-password"
          minLength={10}
          required
          autoFocus
        />
      </label>
      <label className="campo">
        <span>Repita a senha</span>
        <input className="inp" type="password" name="confirmacao" autoComplete="new-password" minLength={10} required />
      </label>
      <p className="dica">Pelo menos 10 caracteres. Uma frase curta é mais fácil de lembrar e difícil de adivinhar.</p>
      <BotaoEnviar pendente="Salvando…">{tipo === "convite" ? "Criar senha e entrar" : "Salvar senha e entrar"}</BotaoEnviar>
    </form>
  );
}
