"use client";

import { useActionState, useState } from "react";
import { BotaoEnviar, Mensagem, type EstadoForm } from "@/componentes/formulario";
import type { Rede } from "@/generated/prisma/enums";
import { CATEGORIAS, KPIS } from "@/lib/estrategia";
import { REDES, ROTULO_REDE } from "@/lib/regras-clientes";
import { acaoCriarPublicacao, acaoSalvarPauta } from "./acoes";

const vazio: EstadoForm = {};

type ClienteOpcao = { id: string; nome: string; redes: Rede[] };
type Pessoa = { id: string; nome: string };

export type ValoresPauta = {
  id?: string;
  clienteId: string;
  titulo: string;
  briefing: string;
  categoria: string;
  kpi: string;
  objetivo: string;
  dataBase: string;
  gaveta: boolean;
  responsavelId: string;
};

/** Formulário da pauta: cria (com cliente e redes) ou edita (aba Pauta). */
export function FormPauta({
  inicial,
  clientes,
  responsaveis,
}: {
  inicial: ValoresPauta;
  clientes?: ClienteOpcao[];
  responsaveis: Pessoa[];
}) {
  const criando = !inicial.id;
  const [estado, acao] = useActionState(criando ? acaoCriarPublicacao : acaoSalvarPauta, vazio);
  const v = estado.valores;
  const val = (k: keyof ValoresPauta) => (v ? (v[k] ?? "") : String(inicial[k] ?? ""));
  const [gaveta, setGaveta] = useState(v ? v.gaveta === "on" : inicial.gaveta);
  const [clienteId, setClienteId] = useState(val("clienteId"));
  const redesDoCliente = clientes?.find((c) => c.id === clienteId)?.redes ?? [];
  const redesMarcadas = v?.redes ? v.redes.split(",") : null;

  return (
    <form action={acao} className="form bloco" key={JSON.stringify(v ?? {})}>
      {inicial.id && <input type="hidden" name="id" value={inicial.id} />}
      <Mensagem erro={estado.erro} sucesso={estado.sucesso} />

      {criando && (
        <label className="campo">
          <span>Cliente *</span>
          <select className="inp" name="clienteId" required value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
            <option value="" disabled>
              Escolha…
            </option>
            {clientes?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </label>
      )}

      <label className="campo">
        <span>Título da pauta *</span>
        <input className="inp" name="titulo" required maxLength={150} defaultValue={val("titulo")} placeholder="Ex.: Lançamento do cold brew de verão" />
      </label>
      <label className="campo">
        <span>Briefing</span>
        <textarea className="inp area" name="briefing" maxLength={5000} defaultValue={val("briefing")} placeholder="A ideia do conteúdo, para o cliente aprovar a pauta" />
      </label>

      <div className="grade-2">
        <div className="campo">
          <span>Data e hora de publicação (Brasília)</span>
          <input className="inp" type="datetime-local" name="dataBase" defaultValue={val("dataBase")} disabled={gaveta} required={!gaveta} />
          <label className="opcao opcao-linha">
            <input type="checkbox" name="gaveta" checked={gaveta} onChange={(e) => setGaveta(e.target.checked)} />
            Conteúdo de gaveta (sem data definida)
          </label>
        </div>
        <label className="campo">
          <span>Responsável da equipe</span>
          <select className="inp" name="responsavelId" defaultValue={val("responsavelId")}>
            <option value="">{criando ? "O responsável do cliente" : "Nenhum"}</option>
            {responsaveis.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="campo">
          <span>Categoria</span>
          <select className="inp" name="categoria" defaultValue={val("categoria")}>
            <option value="">Selecione</option>
            {CATEGORIAS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="campo">
          <span>KPI principal</span>
          <select className="inp" name="kpi" defaultValue={val("kpi")}>
            <option value="">Selecione</option>
            {KPIS.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="campo">
        <span>Objetivo</span>
        <input className="inp" name="objetivo" maxLength={300} defaultValue={val("objetivo")} placeholder="Ex.: gerar visitas à loja na semana de lançamento" />
      </label>

      {criando && (
        <fieldset className="campo redes" key={clienteId}>
          <legend>Redes *</legend>
          <div className="opcoes">
            {REDES.map((r) => (
              <label key={r} className="opcao">
                <input
                  type="checkbox"
                  name="redes"
                  value={r}
                  defaultChecked={redesMarcadas ? redesMarcadas.includes(r) : redesDoCliente.includes(r)}
                />
                {ROTULO_REDE[r]}
              </label>
            ))}
          </div>
          <small className="dica">Já vêm marcadas as redes atendidas do cliente. Cada rede vira uma aba no editor.</small>
        </fieldset>
      )}

      <div className="acoes">
        <BotaoEnviar pendente="Salvando…">{criando ? "Criar pauta" : "Salvar pauta"}</BotaoEnviar>
      </div>
    </form>
  );
}
