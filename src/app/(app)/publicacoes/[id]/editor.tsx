"use client";

import { useActionState, useState } from "react";
import { Operacoes } from "@/componentes/acao";
import { EnviarArquivos } from "@/componentes/enviar-arquivos";
import { alteracaoDoFormulario, usePrevia } from "@/componentes/simulacoes/previa";
import { BotaoEnviar, Mensagem, type EstadoForm } from "@/componentes/formulario";
import type { Formato, Rede } from "@/generated/prisma/enums";
import { ROTULO_REDE } from "@/lib/regras-clientes";
import {
  avisosDeTexto,
  contarCaracteres,
  contarHashtags,
  FORMATOS_MULTIPLOS,
  FORMATOS_POR_REDE,
  FORMATOS_SEM_MIDIA,
  FORMATOS_VIDEO,
  LIMITE_TEXTO,
  rotuloFormato,
  rotuloLegenda,
  rotuloMidia,
  rotuloSubtitulo,
  rotuloTitulo,
} from "@/lib/redes";
import { acaoMidia, acaoRemoverRede, acaoSalvarModelo, acaoSalvarVariante } from "../acoes";

const vazio: EstadoForm = {};

export type MidiaVista = { id: string; nome: string; tipo: "imagem" | "video"; tamanho: string };

/** Contador de caracteres e hashtags de um texto, para uma rede. */
function Contador({ rede, texto }: { rede: Rede; texto: string }) {
  const avisos = avisosDeTexto(rede, texto);
  return (
    <small className={`contador${avisos.length ? " ruim" : ""}`}>
      {ROTULO_REDE[rede]}: {contarCaracteres(texto).toLocaleString("pt-BR")} / {LIMITE_TEXTO[rede].toLocaleString("pt-BR")} caracteres ·{" "}
      {contarHashtags(texto)} hashtags{avisos.length ? ` — ${avisos.join(" ")}` : ""}
    </small>
  );
}

/** Miniaturas de um grupo de mídias, com mover e remover. */
export function Midias({ midias, vazioTexto }: { midias: MidiaVista[]; vazioTexto: string }) {
  if (midias.length === 0) return <p className="dica">{vazioTexto}</p>;
  return (
    <ol className="midias">
      {midias.map((m, i) => (
        <li key={m.id} className="midia">
          <a href={`/api/midias/${m.id}`} target="_blank" rel="noreferrer" className="miniatura" title={`Abrir ${m.nome}`}>
            {/* Miniatura gerada pelo Drive e repassada pelo app */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/midias/${m.id}?miniatura=1`} alt={m.nome} loading="lazy" />
            {m.tipo === "video" && <span className="selo-video">▶</span>}
          </a>
          <small title={m.nome}>
            {i + 1}. {m.nome} · {m.tamanho}
          </small>
          <Operacoes
            acao={acaoMidia}
            id={m.id}
            operacoes={[
              ...(i > 0 ? [{ valor: "antes", rotulo: "←", pendente: "…" }] : []),
              ...(i < midias.length - 1 ? [{ valor: "depois", rotulo: "→", pendente: "…" }] : []),
              { valor: "remover", rotulo: "Remover", pendente: "…", variante: "perigo" as const, confirmar: `Remover ${m.nome}? O arquivo continua no Drive.` },
            ]}
          />
        </li>
      ))}
    </ol>
  );
}

/** Aba Modelo: legenda-base (herdada pelas redes), recado ao cliente e nota interna. */
export function FormModelo({
  id,
  redes,
  legendaModelo,
  recadoCliente,
  notaInterna,
}: {
  id: string;
  redes: Rede[];
  legendaModelo: string;
  recadoCliente: string;
  notaInterna: string;
}) {
  const [estado, acao] = useActionState(acaoSalvarModelo, vazio);
  const [legenda, setLegenda] = useState(estado.valores?.legendaModelo ?? legendaModelo);
  const { mudarModelo } = usePrevia();
  return (
    <form action={acao} className="form">
      <input type="hidden" name="id" value={id} />
      <label className="campo">
        <span>Legenda-modelo</span>
        <textarea
          className="inp area alta"
          name="legendaModelo"
          value={legenda}
          onChange={(e) => {
            setLegenda(e.target.value);
            mudarModelo(e.target.value);
          }}
          placeholder="Texto-base com hashtags e menções. Cada rede usa este texto, a menos que tenha o próprio."
        />
      </label>
      <div className="contadores">
        {redes.map((r) => (
          <Contador key={r} rede={r} texto={legenda} />
        ))}
      </div>
      <div className="grade-2">
        <label className="campo">
          <span>Recado ao cliente</span>
          <textarea className="inp area" name="recadoCliente" maxLength={3000} defaultValue={recadoCliente} placeholder="Contexto que o cliente precisa saber antes de aprovar" />
        </label>
        <label className="campo">
          <span>Nota interna (só a equipe vê)</span>
          <textarea className="inp area nota" name="notaInterna" maxLength={3000} defaultValue={notaInterna} placeholder="Combinados internos, fornecedores, lembretes" />
        </label>
      </div>
      <Mensagem erro={estado.erro} sucesso={estado.sucesso} />
      <div className="acoes">
        <BotaoEnviar pendente="Salvando…">Salvar Modelo</BotaoEnviar>
      </div>
    </form>
  );
}

export type VarianteVista = {
  id: string;
  publicacaoId: string;
  rede: Rede;
  formato: Formato;
  titulo: string;
  legenda: string | null;
  dataPublicacao: string;
  cta: string;
  link: string;
  subtitulo: string;
  enqueteOpcoes: string;
  enqueteDias: string;
  impulsionar: boolean;
  impulsoValor: string;
  impulsoDias: string;
  linkDrive: string;
  podeRemover: boolean;
};

/** Aba de uma rede: herda o Modelo e pode sobrescrever formato, texto, data e campos do formato. */
export function FormVariante({
  v,
  legendaModelo,
  dataBaseTexto,
  midiasProprias,
  midiasModelo,
  capa,
}: {
  v: VarianteVista;
  legendaModelo: string;
  dataBaseTexto: string;
  midiasProprias: MidiaVista[];
  midiasModelo: MidiaVista[];
  capa: MidiaVista[];
}) {
  const [estado, acao] = useActionState(acaoSalvarVariante, vazio);
  const [formato, setFormato] = useState<Formato>(v.formato);
  const [usarModelo, setUsarModelo] = useState(v.legenda === null);
  const [legenda, setLegenda] = useState(v.legenda ?? legendaModelo);
  const [usarDataBase, setUsarDataBase] = useState(!v.dataPublicacao);
  const [impulsionar, setImpulsionar] = useState(v.impulsionar);
  const textoAtual = usarModelo ? legendaModelo : legenda;
  const { mudarRede } = usePrevia();
  // Cada mudança no formulário vai para a prévia ao vivo (antes de salvar)
  const avisarPrevia = (e: React.FormEvent<HTMLFormElement>) => mudarRede(v.rede, alteracaoDoFormulario(e.currentTarget));
  const subtitulo = rotuloSubtitulo(v.rede, formato);
  const semMidia = FORMATOS_SEM_MIDIA.includes(formato);

  return (
    <>
      <form action={acao} className="form" onInput={avisarPrevia} onChange={avisarPrevia}>
        <input type="hidden" name="id" value={v.id} />
        <input type="hidden" name="publicacaoId" value={v.publicacaoId} />

        <div className="grade-2">
          <label className="campo">
            <span>Formato</span>
            <select className="inp" name="formato" value={formato} onChange={(e) => setFormato(e.target.value as Formato)}>
              {FORMATOS_POR_REDE[v.rede].map((f) => (
                <option key={f} value={f}>
                  {rotuloFormato(v.rede, f)}
                </option>
              ))}
            </select>
          </label>
          <label className="campo">
            <span>{rotuloTitulo(v.rede, formato)}</span>
            <input className="inp" name="titulo" maxLength={formato === "enquete" ? 140 : 150} defaultValue={v.titulo} />
          </label>
        </div>

        {subtitulo && (
          <label className="campo">
            <span>{subtitulo}</span>
            <textarea className="inp area" name="subtitulo" maxLength={3000} defaultValue={v.subtitulo} />
          </label>
        )}

        {formato === "enquete" && (
          <div className="grade-2">
            <label className="campo">
              <span>Opções da enquete (uma por linha, de 2 a 4, até 30 caracteres)</span>
              <textarea className="inp area" name="enqueteOpcoes" defaultValue={v.enqueteOpcoes} />
            </label>
            <label className="campo">
              <span>Duração da enquete</span>
              <select className="inp" name="enqueteDias" defaultValue={v.enqueteDias || "7"}>
                <option value="1">1 dia</option>
                <option value="3">3 dias</option>
                <option value="7">1 semana</option>
                <option value="14">2 semanas</option>
              </select>
            </label>
          </div>
        )}

        <div className="campo">
          <span>{rotuloLegenda(v.rede, formato)}</span>
          <label className="opcao opcao-linha">
            <input
              type="checkbox"
              name="usarModelo"
              checked={usarModelo}
              onChange={(e) => {
                setUsarModelo(e.target.checked);
                if (!e.target.checked && !legenda) setLegenda(legendaModelo);
              }}
            />
            Usar a legenda do Modelo
          </label>
          <textarea
            className="inp area alta"
            name="legenda"
            value={textoAtual}
            readOnly={usarModelo}
            aria-readonly={usarModelo}
            onChange={(e) => setLegenda(e.target.value)}
          />
          <Contador rede={v.rede} texto={textoAtual} />
          {usarModelo && <small className="dica">Desmarque para escrever um texto só para {ROTULO_REDE[v.rede]}.</small>}
        </div>

        <div className="grade-2">
          <div className="campo">
            <span>Data e hora nesta rede (Brasília)</span>
            <label className="opcao opcao-linha">
              <input type="checkbox" name="usarDataBase" checked={usarDataBase} onChange={(e) => setUsarDataBase(e.target.checked)} />
              Usar a data da pauta ({dataBaseTexto})
            </label>
            {!usarDataBase && <input className="inp" type="datetime-local" name="dataPublicacao" defaultValue={v.dataPublicacao} />}
          </div>
          <label className="campo">
            <span>CTA (opcional)</span>
            <input className="inp" name="cta" maxLength={60} defaultValue={v.cta} placeholder="Saiba mais, Comprar agora…" />
          </label>
          <label className="campo">
            <span>Link (opcional)</span>
            <input className="inp" name="link" defaultValue={v.link} placeholder="https://" />
          </label>
          <label className="campo">
            <span>Link da peça em alta no Drive (opcional)</span>
            <input className="inp" name="linkDrive" defaultValue={v.linkDrive} placeholder="https://drive.google.com/…" />
          </label>
        </div>

        <div className="campo">
          <span>Impulsionamento</span>
          <label className="opcao opcao-linha">
            <input type="checkbox" name="impulsionar" checked={impulsionar} onChange={(e) => setImpulsionar(e.target.checked)} />
            Vai ser impulsionado
          </label>
          {impulsionar && (
            <div className="grade-2">
              <label className="campo">
                <span>Valor (R$, opcional)</span>
                <input className="inp" name="impulsoValor" inputMode="decimal" defaultValue={v.impulsoValor} placeholder="500,00" />
              </label>
              <label className="campo">
                <span>Período (dias, opcional)</span>
                <input className="inp" name="impulsoDias" type="number" min={1} max={365} defaultValue={v.impulsoDias} placeholder="7" />
              </label>
            </div>
          )}
        </div>

        <Mensagem erro={estado.erro} sucesso={estado.sucesso} />
        <div className="acoes">
          <BotaoEnviar pendente="Salvando…">Salvar {ROTULO_REDE[v.rede]}</BotaoEnviar>
        </div>
      </form>

      <section className="bloco-midia" aria-label={`Mídia de ${ROTULO_REDE[v.rede]}`}>
        <h3>{rotuloMidia(v.rede, formato)}</h3>
        {formato !== v.formato && <p className="dica">Salve a rede para aplicar o novo formato.</p>}
        {semMidia ? (
          <p className="dica">Este formato é só texto.</p>
        ) : (
          <>
            {midiasProprias.length > 0 ? (
              <Midias midias={midiasProprias} vazioTexto="" />
            ) : (
              <>
                <p className="dica">
                  {midiasModelo.length
                    ? `Sem mídia própria: usa as ${midiasModelo.length} mídia(s) do Modelo. Envie arquivos aqui para usar outros só nesta rede.`
                    : "Sem mídia ainda. Envie aqui, ou no Modelo para usar em todas as redes."}
                </p>
              </>
            )}
            <EnviarArquivos
              destino={{ destino: "publicacao", publicacaoId: v.publicacaoId, varianteId: v.id, uso: "peca" }}
              multiplo={FORMATOS_MULTIPLOS.includes(formato)}
              rotulo={midiasProprias.length ? "+ Enviar mais" : "+ Enviar mídia só desta rede"}
            />
            {FORMATOS_VIDEO.includes(formato) && (
              <div className="capa">
                <h4>Capa do vídeo</h4>
                <p className="dica">Aparece na prévia e é aprovada junto com o vídeo.</p>
                <Midias midias={capa} vazioTexto="Sem capa." />
                <EnviarArquivos
                  destino={{ destino: "publicacao", publicacaoId: v.publicacaoId, varianteId: v.id, uso: "capa" }}
                  multiplo={false}
                  aceita="image/*"
                  rotulo={capa.length ? "Trocar capa" : "+ Enviar capa"}
                />
              </div>
            )}
          </>
        )}
      </section>

      {v.podeRemover && (
        <section className="bloco-midia" aria-label="Tirar rede">
          <FormRemoverRede id={v.id} publicacaoId={v.publicacaoId} rede={v.rede} />
        </section>
      )}
    </>
  );
}

function FormRemoverRede({ id, publicacaoId, rede }: { id: string; publicacaoId: string; rede: Rede }) {
  const [estado, acao] = useActionState(acaoRemoverRede, vazio);
  return (
    <form action={acao}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="publicacaoId" value={publicacaoId} />
      <BotaoEnviar variante="perigo" pequeno pendente="Tirando…" confirmar={`Tirar ${ROTULO_REDE[rede]} desta publicação?`}>
        Tirar {ROTULO_REDE[rede]} desta publicação
      </BotaoEnviar>
      <Mensagem erro={estado.erro} />
    </form>
  );
}
