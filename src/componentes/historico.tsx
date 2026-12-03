import { formatarDataHora } from "@/lib/datas";
import { ROTULO_ACAO } from "@/lib/fluxo";
import { ROTULO_REDE } from "@/lib/regras-clientes";
import type { Rede } from "@/generated/prisma/enums";

type EventoVista = {
  id: string;
  acao: string;
  comentario: string | null;
  versao: number | null;
  papelAutor: string;
  emNomeDoCliente: boolean;
  meio: string | null;
  dataInformada: Date | null;
  midiaProvaId: string | null;
  criadoEm: Date;
  autor: { nome: string } | null;
  variante: { rede: Rede } | null;
};

/** Linha do tempo da publicação (o histórico é só de inclusão). */
export function Historico({ eventos, nomeCliente }: { eventos: EventoVista[]; nomeCliente?: string }) {
  if (eventos.length === 0) return <p className="dica">Nada aconteceu ainda.</p>;
  return (
    <ol className="linha-do-tempo">
      {eventos.map((e) => (
        <li key={e.id} className={e.papelAutor === "cliente" ? "do-cliente" : ""}>
          <div>
            <b>{e.autor?.nome ?? "Alguém"}</b> {ROTULO_ACAO[e.acao] ?? e.acao}
            {e.variante ? ` · ${ROTULO_REDE[e.variante.rede]}` : " · Pauta"}
            {e.versao && ["enviar", "aprovar", "aprovar_em_nome", "ajuste", "reprovar"].includes(e.acao) ? ` · versão ${e.versao}` : ""}
          </div>
          {e.emNomeDoCliente && (
            <div className="dica">
              Em nome de {nomeCliente ?? "o cliente"}, via {e.meio}
              {e.dataInformada ? `, em ${formatarDataHora(e.dataInformada)}` : ""}
              {e.midiaProvaId && (
                <>
                  {" · "}
                  <a href={`/api/midias/${e.midiaProvaId}`} target="_blank" rel="noreferrer">
                    ver print
                  </a>
                </>
              )}
            </div>
          )}
          {e.comentario && <blockquote>“{e.comentario}”</blockquote>}
          <time className="dica">{formatarDataHora(e.criadoEm)}</time>
        </li>
      ))}
    </ol>
  );
}
