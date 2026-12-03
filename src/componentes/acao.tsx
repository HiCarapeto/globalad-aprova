"use client";

import { useActionState } from "react";
import { BotaoEnviar, Mensagem, type EstadoForm } from "./formulario";

const vazio: EstadoForm = {};

export type Operacao = {
  valor: string;
  rotulo: string;
  pendente: string;
  variante?: "primario" | "secundario" | "perigo";
  confirmar?: string;
};

/**
 * Um formulário com vários botões de operação (ex.: reenviar, desativar).
 * A ação do servidor recebe "id" e "operacao". A mensagem fica aqui, num
 * componente que não some quando os botões mudam depois da operação.
 */
export function Operacoes({
  acao,
  id,
  operacoes,
}: {
  acao: (e: EstadoForm, f: FormData) => Promise<EstadoForm>;
  id: string;
  operacoes: Operacao[];
}) {
  const [estado, executar] = useActionState(acao, vazio);
  return (
    <>
      {operacoes.length > 0 && (
        <form action={executar} className="acoes">
          <input type="hidden" name="id" value={id} />
          {operacoes.map((o) => (
            <BotaoEnviar
              key={o.valor}
              name="operacao"
              value={o.valor}
              variante={o.variante ?? "secundario"}
              pendente={o.pendente}
              confirmar={o.confirmar}
              pequeno
            >
              {o.rotulo}
            </BotaoEnviar>
          ))}
        </form>
      )}
      <Mensagem erro={estado.erro} sucesso={estado.sucesso} />
    </>
  );
}
