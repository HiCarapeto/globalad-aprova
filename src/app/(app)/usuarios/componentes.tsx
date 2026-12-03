"use client";

import { useActionState, useState } from "react";
import { Operacoes, type Operacao } from "@/componentes/acao";
import { BotaoEnviar, Mensagem, type EstadoForm } from "@/componentes/formulario";
import type { Papel, StatusUsuario } from "@/generated/prisma/enums";
import { PAPEIS, ROTULO_PAPEL, ROTULO_STATUS } from "@/lib/regras-usuarios";
import { acaoAtualizar, acaoConvidar, acaoOperacaoUsuario } from "./acoes";

const vazio: EstadoForm = {};

export type ClienteOpcao = { id: string; nome: string };

/** Caixas para escolher os clientes que a pessoa vê (admin vê todos). */
function SeletorClientes({ clientes, marcados }: { clientes: ClienteOpcao[]; marcados: string[] }) {
  if (clientes.length === 0)
    return <p className="dica">Nenhum cliente cadastrado ainda. Os clientes de cada pessoa são escolhidos aqui depois.</p>;
  return (
    <fieldset className="campo">
      <legend>Clientes que vê (admin vê todos)</legend>
      <div className="opcoes">
        {clientes.map((c) => (
          <label key={c.id} className="opcao">
            <input type="checkbox" name="clientes" value={c.id} defaultChecked={marcados.includes(c.id)} />
            {c.nome}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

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

export function FormConvidar({ clientes }: { clientes: ClienteOpcao[] }) {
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
      <SeletorClientes clientes={clientes} marcados={[]} />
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
  clienteIds: string[];
};

export function LinhaUsuario({ u, clientes }: { u: Dados; clientes: ClienteOpcao[] }) {
  const [estadoEdicao, salvar] = useActionState(acaoAtualizar, vazio);
  // Estado da edição no momento em que "Editar" foi clicado (null = fechada).
  // Quando salvar dá certo, o estado muda sem erro: a edição fecha sozinha.
  const [marco, setMarco] = useState<EstadoForm | null>(null);
  const editando = marco !== null && (estadoEdicao === marco || Boolean(estadoEdicao.erro));
  const salvouAgora = marco !== null && estadoEdicao !== marco && !estadoEdicao.erro;

  const operacoes: Operacao[] = [];
  if (u.status === "convidado") operacoes.push({ valor: "reenviar", rotulo: "Reenviar convite", pendente: "Enviando…" });
  if (u.status !== "desativado" && !u.ehVoce)
    operacoes.push({
      valor: "desativar",
      rotulo: "Desativar",
      pendente: "Desativando…",
      variante: "perigo",
      confirmar: `Desativar ${u.nome}? A pessoa sai de todos os dispositivos e não consegue mais entrar.`,
    });
  if (u.status === "desativado") operacoes.push({ valor: "reativar", rotulo: "Reativar", pendente: "Reativando…" });

  return (
    <div className="usuario">
      <div className="usuario-topo">
        <div className="quem">
          <b>
            {u.nome} {u.ehVoce && <span className="voce">(você)</span>}
          </b>
          <small>{u.email}</small>
          <small className="clientes-do-usuario">
            {u.papel === "admin"
              ? "Vê todos os clientes"
              : u.clienteIds.length
                ? clientes
                    .filter((c) => u.clienteIds.includes(c.id))
                    .map((c) => c.nome)
                    .join(", ")
                : "Nenhum cliente atribuído"}
          </small>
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
              <button type="button" className="btn btn-secundario" onClick={() => setMarco(null)}>
                Cancelar
              </button>
            </div>
          </div>
          {u.papel !== "admin" && <SeletorClientes clientes={clientes} marcados={u.clienteIds} />}
          <Mensagem erro={estadoEdicao !== marco ? estadoEdicao.erro : undefined} />
        </form>
      ) : (
        <div className="acoes">
          <button type="button" className="btn btn-secundario btn-sm" onClick={() => setMarco(estadoEdicao)}>
            Editar
          </button>
          <Operacoes acao={acaoOperacaoUsuario} id={u.id} operacoes={operacoes} />
        </div>
      )}
      {salvouAgora && !editando && <Mensagem sucesso={estadoEdicao.sucesso} />}
    </div>
  );
}
