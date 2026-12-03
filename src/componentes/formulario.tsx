"use client";

import { useFormStatus } from "react-dom";

/** Botão de envio que se desabilita enquanto o formulário é enviado. */
export function BotaoEnviar({
  children,
  pendente,
  variante = "primario",
  confirmar,
  pequeno,
  name,
  value,
}: {
  children: React.ReactNode;
  pendente?: string;
  variante?: "primario" | "secundario" | "perigo" | "link";
  confirmar?: string;
  pequeno?: boolean;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      className={`btn btn-${variante}${pequeno ? " btn-sm" : ""}`}
      disabled={pending}
      onClick={(e) => {
        if (confirmar && !window.confirm(confirmar)) e.preventDefault();
      }}
    >
      {pending && pendente ? pendente : children}
    </button>
  );
}

/** Mensagem de retorno de uma ação (erro ou sucesso). */
export function Mensagem({ erro, sucesso }: { erro?: string; sucesso?: string }) {
  if (erro)
    return (
      <p className="msg msg-erro" role="alert">
        {erro}
      </p>
    );
  if (sucesso)
    return (
      <p className="msg msg-ok" role="status">
        {sucesso}
      </p>
    );
  return null;
}

export type EstadoForm = { erro?: string; sucesso?: string; valores?: Record<string, string> };
