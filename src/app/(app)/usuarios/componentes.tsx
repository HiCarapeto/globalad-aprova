"use client";

import { useActionState, useState } from "react";
import { BotaoEnviar, Mensagem, type EstadoForm } from "@/componentes/formulario";
import type { Papel, StatusUsuario } from "@/generated/prisma/enums";
import { PAPEIS, ROTULO_PAPEL, ROTULO_STATUS } from "@/lib/regras-usuarios";
import { acaoAtualizar, acaoConvidar, acaoDesativar, acaoReativar, acaoReenviar } from "./acoes";

const vazio: EstadoForm = {};

function SeletorPapel({ valor, travado }: { valor?: string; travado?: boolean }) {
  if (travado)
    return (
      <>
        <input type="hidden" name="papel" value={valor} />
        <select className="inp" value={valor} disabled title="Você não pode mudar o seu próprio papel">
          {PAPEIS.map((p) => (
            <option key={p} value={p}>
              {ROTULO_PAPEL[p]}
            </option>
          ))}
        </select>
      </>
    );
  return (
    <select className="inp" name="papel" defaultValue={valor || ""} required>
      <option value="" disabled>
        Escolha…
      </option>
      {PAPEIS.map((p) => (
        <option key={p} value={p}>
          {ROTULO_PAPEL[p]}
        </option>
      ))}
    </select>
  );
}

export function FormConvidar() {
  const [estado, acao] = useActionState(acaoConvidar, vazio);
  // Remonta os campos depois de um convite certo, para limpar o formulário
  const chave = estado.sucesso ?? "inicial";
  return (
    <form action={acao} className="form" key={chave}>
      <div className="form-linha">
        <label className="campo">
          <span>Nome</span>
          <input className="inp" name="nome" required maxLength={120} defaultValue={estado.valores?.nome} />
        </label>
        <label className="campo">
          <span>E-mail</span>
          <input className="inp" type="email" name="email" required defaultValue={estado.valores?.email} />
        </label>
        <label className="campo">
          <span>Papel</span>
          <SeletorPapel valor={estado.valores?.papel} />
        </label>
        <BotaoEnviar pendente="Enviando…">Convidar</BotaoEnviar>
      </div>
      <Mensagem erro={estado.erro} sucesso={estado.sucesso} />
    </form>
  );
}

type Dados = {
  id: string;
  nome: string;
  email: string;
  papel: Papel;
  status: StatusUsuario;
  ehVoce: boolean;
};

/** Um botão de ação que é um formulário próprio, com mensagem de retorno. */
function Acao({
  acao,
  id,
  rotulo,
  pendente,
  variante = "secundario",
  confirmar,
  aoTerminar,
}: {
  acao: (e: EstadoForm, f: FormData) => Promise<EstadoForm>;
  id: string;
  rotulo: string;
  pendente: string;
  variante?: "secundario" | "perigo";
  confirmar?: string;
  aoTerminar: (e: EstadoForm) => void;
}) {
  const [, executar] = useActionState(async (anterior: EstadoForm, form: FormData) => {
    const estado = await acao(anterior, form);
    aoTerminar(estado);
    return estado;
  }, vazio);
  return (
    <form action={executar}>
      <input type="hidden" name="id" value={id} />
      <BotaoEnviar variante={variante} pendente={pendente} confirmar={confirmar} pequeno>
        {rotulo}
      </BotaoEnviar>
    </form>
  );
}

export function LinhaUsuario({ u }: { u: Dados }) {
  const [editando, setEditando] = useState(false);
  const [retorno, setRetorno] = useState<EstadoForm>({});
  const [estadoEdicao, salvar] = useActionState(async (anterior: EstadoForm, form: FormData) => {
    const estado = await acaoAtualizar(anterior, form);
    // O erro aparece dentro do formulário; o sucesso, na linha
    if (!estado.erro) {
      setEditando(false);
      setRetorno(estado);
    }
    return estado;
  }, vazio);

  return (
    <div className="usuario">
      <div className="usuario-topo">
        <div className="quem">
          <b>
            {u.nome} {u.ehVoce && <span className="voce">(você)</span>}
          </b>
          <small>{u.email}</small>
        </div>
        <span className={`pill pill-${u.papel}`}>{ROTULO_PAPEL[u.papel]}</span>
        <span className={`pill pill-${u.status}`}>{ROTULO_STATUS[u.status]}</span>
      </div>

      {editando ? (
        <form action={salvar} className="form" style={{ marginTop: 0 }}>
          <input type="hidden" name="id" value={u.id} />
          <div className="form-linha">
            <label className="campo">
              <span>Nome</span>
              <input className="inp" name="nome" required maxLength={120} defaultValue={u.nome} />
            </label>
            <label className="campo">
              <span>E-mail</span>
              <input className="inp" value={u.email} disabled />
            </label>
            <label className="campo">
              <span>Papel</span>
              <SeletorPapel valor={u.papel} travado={u.ehVoce} />
            </label>
            <div className="acoes">
              <BotaoEnviar pendente="Salvando…">Salvar</BotaoEnviar>
              <button type="button" className="btn btn-secundario" onClick={() => setEditando(false)}>
                Cancelar
              </button>
            </div>
          </div>
          <Mensagem erro={estadoEdicao.erro} />
        </form>
      ) : (
        <div className="acoes">
          <button
            type="button"
            className="btn btn-secundario btn-sm"
            onClick={() => {
              setRetorno({});
              setEditando(true);
            }}
          >
            Editar
          </button>
          {u.status === "convidado" && (
            <Acao acao={acaoReenviar} id={u.id} rotulo="Reenviar convite" pendente="Enviando…" aoTerminar={setRetorno} />
          )}
          {u.status !== "desativado" && !u.ehVoce && (
            <Acao
              acao={acaoDesativar}
              id={u.id}
              rotulo="Desativar"
              pendente="Desativando…"
              variante="perigo"
              confirmar={`Desativar ${u.nome}? A pessoa sai de todos os dispositivos e não consegue mais entrar.`}
              aoTerminar={setRetorno}
            />
          )}
          {u.status === "desativado" && (
            <Acao acao={acaoReativar} id={u.id} rotulo="Reativar" pendente="Reativando…" aoTerminar={setRetorno} />
          )}
        </div>
      )}
      <Mensagem erro={retorno.erro} sucesso={retorno.sucesso} />
    </div>
  );
}
