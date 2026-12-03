"use client";

import { useActionState, useState } from "react";
import { Operacoes, type Operacao } from "@/componentes/acao";
import { BotaoEnviar, Mensagem, type EstadoForm } from "@/componentes/formulario";
import type { Rede } from "@/generated/prisma/enums";
import { REDES, ROTULO_REDE } from "@/lib/regras-clientes";
import { acaoCriarCliente, acaoOperacaoCliente, acaoSalvarCliente } from "./acoes";

const vazio: EstadoForm = {};

type Pessoa = { id: string; nome: string; email: string };

export type ClienteForm = {
  id?: string;
  nome: string;
  arroba: string;
  segmento: string;
  cor: string;
  site: string;
  cidade: string;
  redes: Rede[];
  aprovadorId: string;
  responsavelId: string;
};

export function FormCliente({
  cliente,
  aprovadores,
  responsaveis,
  avisoInicial,
}: {
  cliente: ClienteForm;
  aprovadores: Pessoa[];
  responsaveis: Pessoa[];
  avisoInicial?: string;
}) {
  const editando = Boolean(cliente.id);
  const [estado, acao] = useActionState(editando ? acaoSalvarCliente : acaoCriarCliente, vazio);
  // Depois de um erro, o formulário volta com o que foi digitado
  const v = estado.valores;
  const val = (campo: keyof ClienteForm) => (v ? (v[campo] ?? "") : String(cliente[campo] ?? ""));
  const redes = v ? (v.redes ? v.redes.split(",") : []) : cliente.redes;
  const [cor, setCor] = useState(val("cor") || "#ff93bb");
  const chave = JSON.stringify(v ?? {});

  return (
    <form action={acao} className="form bloco" key={chave}>
      {cliente.id && <input type="hidden" name="id" value={cliente.id} />}
      <Mensagem erro={estado.erro} sucesso={estado.sucesso ?? (estado.erro ? undefined : avisoInicial)} />

      <div className="grade-2">
        <label className="campo">
          <span>Nome *</span>
          <input className="inp" name="nome" required maxLength={120} defaultValue={val("nome")} />
        </label>
        <label className="campo">
          <span>@ principal</span>
          <input className="inp" name="arroba" placeholder="@marca" maxLength={61} defaultValue={val("arroba") && `@${val("arroba").replace(/^@/, "")}`} />
        </label>
        <label className="campo">
          <span>Segmento</span>
          <input className="inp" name="segmento" maxLength={80} placeholder="Ex.: Alimentação" defaultValue={val("segmento")} />
        </label>
        <label className="campo">
          <span>Cidade</span>
          <input className="inp" name="cidade" maxLength={80} defaultValue={val("cidade")} />
        </label>
        <label className="campo">
          <span>Site</span>
          <input className="inp" name="site" maxLength={200} placeholder="marca.com.br" defaultValue={val("site")} />
        </label>
        <div className="campo">
          <span>Cor da marca</span>
          <div className="cor-linha">
            <input type="color" aria-label="Escolher cor" value={cor} onChange={(e) => setCor(e.target.value)} />
            <input className="inp" name="cor" value={cor} onChange={(e) => setCor(e.target.value)} maxLength={7} />
          </div>
        </div>
      </div>

      <fieldset className="campo redes">
        <legend>Redes atendidas</legend>
        <div className="opcoes">
          {REDES.map((r) => (
            <label key={r} className="opcao">
              <input type="checkbox" name="redes" value={r} defaultChecked={redes.includes(r)} />
              {ROTULO_REDE[r]}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grade-2">
        <label className="campo">
          <span>Aprovador (usuário do tipo Cliente)</span>
          <select className="inp" name="aprovadorId" defaultValue={val("aprovadorId")}>
            <option value="">Nenhum por enquanto</option>
            {aprovadores.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome} · {p.email}
              </option>
            ))}
          </select>
          {aprovadores.length === 0 && (
            <small className="dica">Convide o aprovador em Usuários, com o papel Cliente, e volte aqui.</small>
          )}
        </label>
        <label className="campo">
          <span>Responsável da equipe</span>
          <select className="inp" name="responsavelId" defaultValue={val("responsavelId")}>
            <option value="">Nenhum por enquanto</option>
            {responsaveis.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome} · {p.email}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="dica">O aprovador e o responsável passam a ver este cliente automaticamente.</p>

      <div className="acoes">
        <BotaoEnviar pendente="Salvando…">{editando ? "Salvar" : "Cadastrar cliente"}</BotaoEnviar>
      </div>
    </form>
  );
}

/** Ações do cliente (criar pasta, lixeira, restaurar), com mensagem. */
export function AcoesCliente({
  id,
  nome,
  semPasta,
  naLixeira,
}: {
  id: string;
  nome: string;
  semPasta?: boolean;
  naLixeira?: boolean;
}) {
  const operacoes: Operacao[] = naLixeira
    ? [{ valor: "restaurar", rotulo: "Restaurar", pendente: "Restaurando…" }]
    : [
        ...(semPasta ? [{ valor: "criar-pasta", rotulo: "Criar pasta no Drive", pendente: "Criando…" }] : []),
        {
          valor: "excluir",
          rotulo: "Mover para a lixeira",
          pendente: "Movendo…",
          variante: "perigo" as const,
          confirmar: `Mover ${nome} para a lixeira? Ele some das telas, mas pode ser restaurado. A pasta no Drive continua.`,
        },
      ];
  return <Operacoes acao={acaoOperacaoCliente} id={id} operacoes={operacoes} />;
}
