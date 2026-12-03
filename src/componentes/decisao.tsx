"use client";

import { useActionState, useState } from "react";
import { acaoAprovarTudo, acaoEnviarTudo, acaoNaPauta, acaoNaRede } from "@/app/(app)/aprovacao-acoes";
import { EnviarArquivos } from "./enviar-arquivos";
import { BotaoEnviar, Mensagem, type EstadoForm } from "./formulario";

const vazio: EstadoForm = {};

type Opcao = { acao: string; rotulo: string; variante?: "primario" | "secundario" | "perigo" };

const MEIOS = ["Call", "WhatsApp", "E-mail", "Reunião presencial", "Outro"];
const COM_COMENTARIO = new Set(["ajuste", "reprovar", "ajuste_pauta", "reprovar_pauta"]);
const EM_NOME = new Set(["aprovar_em_nome", "aprovar_pauta_em_nome"]);

function agoraLocal() {
  const d = new Date(Date.now() - 3 * 3600_000);
  return d.toISOString().slice(0, 16);
}

/**
 * Painel de decisão de uma rede ou da pauta. Ações simples enviam na hora;
 * pedir ajuste e reprovar pedem comentário; aprovar em nome pede meio, data e
 * (opcional) print; tirar da gaveta pede a nova data.
 */
export function PainelDeAcoes({
  alvo,
  publicacaoId,
  varianteId,
  opcoes,
  dicaComentario = "Comentário (obrigatório para pedir ajuste ou reprovar)",
}: {
  alvo: "rede" | "pauta";
  publicacaoId: string;
  varianteId?: string;
  opcoes: Opcao[];
  dicaComentario?: string;
}) {
  const [estado, acao] = useActionState(alvo === "rede" ? acaoNaRede : acaoNaPauta, vazio);
  const [aberta, setAberta] = useState<string | null>(null);
  const [prova, setProva] = useState<string>("");
  if (opcoes.length === 0) return estado.sucesso ? <Mensagem sucesso={estado.sucesso} /> : null;

  const simples = opcoes.filter((o) => !EM_NOME.has(o.acao) && o.acao !== "agendar");
  const temComentario = opcoes.some((o) => COM_COMENTARIO.has(o.acao));
  const emNome = opcoes.find((o) => EM_NOME.has(o.acao));
  const agendar = opcoes.find((o) => o.acao === "agendar");

  return (
    <div className="decisao">
      <form action={acao} className="form" style={{ marginTop: 0 }}>
        <input type="hidden" name="publicacaoId" value={publicacaoId} />
        {varianteId && <input type="hidden" name="varianteId" value={varianteId} />}

        {aberta === null && (
          <>
            {temComentario && (
              <label className="campo">
                <span>{dicaComentario}</span>
                <textarea className="inp area" name="comentario" maxLength={3000} placeholder="Conte o que precisa mudar" />
              </label>
            )}
            <div className="acoes">
              {simples.map((o) => (
                <BotaoEnviar key={o.acao} name="acao" value={o.acao} variante={o.variante ?? "secundario"} pendente="…">
                  {o.rotulo}
                </BotaoEnviar>
              ))}
              {emNome && (
                <button type="button" className="btn btn-secundario" onClick={() => setAberta("em_nome")}>
                  {emNome.rotulo}
                </button>
              )}
              {agendar && (
                <button type="button" className="btn btn-secundario" onClick={() => setAberta("agendar")}>
                  {agendar.rotulo}
                </button>
              )}
            </div>
          </>
        )}

        {aberta === "em_nome" && emNome && (
          <fieldset className="campo em-nome">
            <legend>Aprovação recebida por outro meio</legend>
            <div className="grade-2">
              <label className="campo">
                <span>Data e hora da aprovação *</span>
                <input className="inp" type="datetime-local" name="dataInformada" required defaultValue={agoraLocal()} />
              </label>
              <label className="campo">
                <span>Meio *</span>
                <select className="inp" name="meio" required defaultValue="">
                  <option value="" disabled>
                    Escolha…
                  </option>
                  {MEIOS.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="campo">
              <span>Observação (opcional)</span>
              <textarea className="inp area" name="comentario" maxLength={3000} placeholder="Ex.: aprovou por áudio no grupo" />
            </label>
            <input type="hidden" name="midiaProvaId" value={prova} />
            <div className="campo">
              <span>Print como prova (opcional)</span>
              {prova ? (
                <small className="dica">Print anexado ✓</small>
              ) : (
                <EnviarArquivos
                  destino={{ destino: "publicacao", publicacaoId, varianteId: varianteId ?? null, uso: "prova" }}
                  multiplo={false}
                  aceita="image/*"
                  rotulo="+ Anexar print"
                  aoConcluir={setProva}
                />
              )}
            </div>
            <div className="acoes">
              <BotaoEnviar name="acao" value={emNome.acao} pendente="Registrando…">
                Registrar aprovação
              </BotaoEnviar>
              <button type="button" className="btn btn-secundario" onClick={() => setAberta(null)}>
                Voltar
              </button>
            </div>
          </fieldset>
        )}

        {aberta === "agendar" && agendar && (
          <fieldset className="campo em-nome">
            <legend>Tirar da gaveta</legend>
            <label className="campo">
              <span>Nova data e hora de publicação (Brasília) *</span>
              <input className="inp" type="datetime-local" name="data" required />
            </label>
            <label className="opcao opcao-linha">
              <input type="checkbox" name="precisaAprovacao" /> Enviar de novo para o cliente aprovar (nova versão)
            </label>
            <div className="acoes">
              <BotaoEnviar name="acao" value="agendar" pendente="Agendando…">
                Agendar
              </BotaoEnviar>
              <button type="button" className="btn btn-secundario" onClick={() => setAberta(null)}>
                Voltar
              </button>
            </div>
          </fieldset>
        )}

        <Mensagem erro={estado.erro} sucesso={estado.sucesso} />
      </form>
    </div>
  );
}

/** Botão "Enviar para aprovação" da publicação (equipe). */
export function EnviarTudo({ publicacaoId, rotulo }: { publicacaoId: string; rotulo: string }) {
  const [estado, acao] = useActionState(acaoEnviarTudo, vazio);
  return (
    <form action={acao} className="enviar-tudo">
      <input type="hidden" name="publicacaoId" value={publicacaoId} />
      <BotaoEnviar pendente="Enviando…">{rotulo}</BotaoEnviar>
      <Mensagem erro={estado.erro} sucesso={estado.sucesso} />
    </form>
  );
}

/** Botão "Aprovar todas" (cliente). */
export function AprovarTudo({ publicacaoId, total }: { publicacaoId: string; total: number }) {
  const [estado, acao] = useActionState(acaoAprovarTudo, vazio);
  return (
    <form action={acao} className="enviar-tudo">
      <input type="hidden" name="publicacaoId" value={publicacaoId} />
      <BotaoEnviar pendente="Aprovando…" confirmar={`Aprovar as ${total} redes desta publicação?`}>
        Aprovar todas as {total} redes
      </BotaoEnviar>
      <Mensagem erro={estado.erro} sucesso={estado.sucesso} />
    </form>
  );
}
