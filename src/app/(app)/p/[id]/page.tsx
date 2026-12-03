import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AvatarCliente } from "@/componentes/avatar-cliente";
import { AprovarTudo, PainelDeAcoes } from "@/componentes/decisao";
import { Historico } from "@/componentes/historico";
import { Simulacao } from "@/componentes/simulacoes/previa";
import { ehAprovador } from "@/lib/aprovacao";
import { filaDoCliente, historico, marcarLidas, publicacaoParaCliente } from "@/lib/consultas-aprovacao";
import { formatarDataHora } from "@/lib/datas";
import { acoesDaPauta, acoesDaVariante, ROTULO_BOTAO, ROTULO_STATUS_PAUTA, ROTULO_STATUS_VARIANTE, statusGeral } from "@/lib/fluxo";
import { ROTULO_REDE } from "@/lib/regras-clientes";
import { rotuloFormato } from "@/lib/redes";
import { exigirUsuario } from "@/lib/sessao";
import { simDaVersao } from "@/lib/sim-de-versao";

export const metadata: Metadata = { title: "Aprovação · Global AD Aprova" };
export const dynamic = "force-dynamic";

/** A publicação como o cliente vê: a pauta e a última versão enviada de cada rede. */
export default async function PublicacaoDoCliente({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await exigirUsuario();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const p = await publicacaoParaCliente(usuario, id);
  if (!p) notFound();
  await marcarLidas(usuario.id, p.id);

  const decide = ehAprovador(usuario, p.cliente);
  const [fila, eventos] = await Promise.all([filaDoCliente(usuario), historico(p.id)]);
  const posicao = fila.findIndex((f) => f.id === p.id);
  const geral = statusGeral(p.statusPauta, p.variantes.map((v) => v.status));
  const emAprovacao = p.variantes.filter((v) => v.status === "em_aprovacao");
  const variante = (a: string) => (a === "aprovar" ? "primario" : a === "reprovar" || a === "cancelar" ? "perigo" : "secundario");

  return (
    <>
      {posicao >= 0 && (
        <nav className="fila-nav" aria-label="Fila de aprovação">
          <span>
            Para aprovar: <b>{posicao + 1}</b> de {fila.length}
          </span>
          <span className="acoes">
            {posicao > 0 && (
              <Link className="btn btn-secundario btn-sm" href={`/p/${fila[posicao - 1].id}`}>
                ← Anterior
              </Link>
            )}
            {posicao < fila.length - 1 && (
              <Link className="btn btn-secundario btn-sm" href={`/p/${fila[posicao + 1].id}`}>
                Próxima →
              </Link>
            )}
          </span>
        </nav>
      )}

      <div className="titulo-linha">
        <AvatarCliente nome={p.cliente.nome} cor={p.cliente.cor} id={p.cliente.id} logo={p.cliente.logoDriveId} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 className="titulo-pub">{p.titulo}</h1>
          <p className="sub">
            {p.cliente.nome} · {p.gaveta ? "Conteúdo de gaveta (sem data)" : formatarDataHora(p.dataBase)}
          </p>
        </div>
        <div className="status-geral">
          <span className={`pill st-${geral.chave}`}>{geral.rotulo}</span>
          {geral.resumo && <small className="dica">{geral.resumo}</small>}
        </div>
      </div>

      {!decide && usuario.papel === "cliente" && (
        <p className="msg msg-ok" style={{ marginBottom: 16 }}>
          Você acompanha esta publicação. Quem aprova é o aprovador cadastrado pela Global AD.
        </p>
      )}

      {p.recadoCliente && (
        <section className="bloco recado" aria-label="Recado da Global AD">
          <h2>Recado da Global AD</h2>
          <p className="texto-livre">{p.recadoCliente}</p>
        </section>
      )}

      {p.statusPauta !== "rascunho" && (
        <section className="bloco" aria-labelledby="t-pauta">
          <div className="situacao-topo">
            <h2 id="t-pauta">Pauta</h2>
            <span className={`pill st-pauta_${p.statusPauta}`}>{ROTULO_STATUS_PAUTA[p.statusPauta]}</span>
          </div>
          <dl className="pauta-dados">
            {p.briefing && (
              <>
                <dt>Ideia</dt>
                <dd className="texto-livre">{p.briefing}</dd>
              </>
            )}
            {p.objetivo && (
              <>
                <dt>Objetivo</dt>
                <dd>{p.objetivo}</dd>
              </>
            )}
            {(p.categoria || p.kpi) && (
              <>
                <dt>Categoria e KPI</dt>
                <dd>{[p.categoria, p.kpi].filter(Boolean).join(" · ")}</dd>
              </>
            )}
          </dl>
          {decide && (
            <PainelDeAcoes
              alvo="pauta"
              publicacaoId={p.id}
              opcoes={acoesDaPauta(p.statusPauta, "cliente").map((a) => ({
                acao: a,
                rotulo: a === "aprovar_pauta" ? "Aprovar pauta" : a === "ajuste_pauta" ? "Pedir ajuste" : "Reprovar",
                variante: a === "aprovar_pauta" ? "primario" : a === "reprovar_pauta" ? "perigo" : "secundario",
              }))}
            />
          )}
        </section>
      )}

      {decide && emAprovacao.length > 1 && (
        <div className="barra-envio">
          <p className="dica">Pode aprovar tudo de uma vez ou rede por rede, logo abaixo.</p>
          <AprovarTudo publicacaoId={p.id} total={emAprovacao.length} />
        </div>
      )}

      <div className="pecas">
        {p.variantes.map((v) => {
          const versao = v.versoes[0];
          const acoes = decide ? acoesDaVariante(v.status, "cliente", { pautaAprovada: true, alteracoesNaoEnviadas: false, jaEnviada: true }) : [];
          return (
            <section key={v.id} className="bloco peca" aria-label={ROTULO_REDE[v.rede]}>
              <div className="situacao-topo">
                <h2>
                  {ROTULO_REDE[v.rede]} · {rotuloFormato(v.rede, versao.formato)}
                </h2>
                <span className={`pill st-${v.status}`}>{ROTULO_STATUS_VARIANTE[v.status]}</span>
                <span className="dica">
                  Versão {versao.numero} · {versao.dataPublicacao ? formatarDataHora(versao.dataPublicacao) : "sem data"}
                </span>
              </div>
              <div className="peca-grade">
                <Simulacao dados={simDaVersao(v.rede, versao, p.cliente)} />
                <div>
                  {versao.impulsionar && (
                    <p className="dica">
                      Impulsionamento: {versao.impulsoValor ? `R$ ${versao.impulsoValor.toString().replace(".", ",")}` : "valor a definir"}
                      {versao.impulsoDias ? ` por ${versao.impulsoDias} dias` : ""}
                    </p>
                  )}
                  {versao.linkDrive && (
                    <p className="dica">
                      <a href={versao.linkDrive} target="_blank" rel="noreferrer">
                        Abrir a peça em alta no Drive
                      </a>
                    </p>
                  )}
                  {acoes.length > 0 && (
                    <PainelDeAcoes
                      alvo="rede"
                      publicacaoId={p.id}
                      varianteId={v.id}
                      opcoes={acoes.map((a) => ({ acao: a, rotulo: ROTULO_BOTAO[a], variante: variante(a) }))}
                    />
                  )}
                </div>
              </div>
            </section>
          );
        })}
      </div>

      <section className="bloco" aria-labelledby="t-historico">
        <h2 id="t-historico">Histórico</h2>
        <Historico eventos={eventos} nomeCliente={p.cliente.nome} />
      </section>
    </>
  );
}
