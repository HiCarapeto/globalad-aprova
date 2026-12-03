"use client";

import { useActionState } from "react";
import { BotaoEnviar, Mensagem, type EstadoForm } from "@/componentes/formulario";
import type { Rede } from "@/generated/prisma/enums";
import { ROTULO_REDE } from "@/lib/regras-clientes";
import { acaoIncluirRede } from "../acoes";

export function IncluirRede({ id, disponiveis }: { id: string; disponiveis: Rede[] }) {
  const [estado, acao] = useActionState(acaoIncluirRede, {} as EstadoForm);
  if (disponiveis.length === 0) return null;
  return (
    <form action={acao} className="incluir-rede">
      <input type="hidden" name="id" value={id} />
      <select className="inp" name="rede" aria-label="Rede para incluir" defaultValue={disponiveis[0]}>
        {disponiveis.map((r) => (
          <option key={r} value={r}>
            {ROTULO_REDE[r]}
          </option>
        ))}
      </select>
      <BotaoEnviar variante="secundario" pequeno pendente="Incluindo…">
        + Incluir rede
      </BotaoEnviar>
      <Mensagem erro={estado.erro} />
    </form>
  );
}
