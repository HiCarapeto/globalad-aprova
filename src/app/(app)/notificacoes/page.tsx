import type { Metadata } from "next";
import Link from "next/link";
import { notificacoesDe } from "@/lib/consultas-aprovacao";
import { formatarDataHora } from "@/lib/datas";
import { ROTULO_ACAO } from "@/lib/fluxo";
import { ROTULO_REDE } from "@/lib/regras-clientes";
import { exigirUsuario } from "@/lib/sessao";

export const metadata: Metadata = { title: "Notificações · Global AD Aprova" };
export const dynamic = "force-dynamic";

export default async function Notificacoes() {
  const usuario = await exigirUsuario();
  const lista = await notificacoesDe(usuario.id);
  const base = usuario.papel === "cliente" ? "/p/" : "/publicacoes/";
  return (
    <>
      <h1>Notificações</h1>
      <p className="sub">Ficam lidas quando você abre a publicação.</p>
      {lista.length === 0 ? (
        <div className="bloco">
          <p className="dica">Nenhuma notificação.</p>
        </div>
      ) : (
        <ol className="lista-usuarios notificacoes">
          {lista.map((n) => {
            const e = n.evento;
            return (
              <li key={n.id}>
                <Link href={`${base}${e.publicacao.id}`} className={`usuario linha-pub${n.lidaEm ? "" : " nao-lida"}`}>
                  <div>
                    <b>{e.autor?.nome ?? "Alguém"}</b> {ROTULO_ACAO[e.acao] ?? e.acao}
                    {e.variante ? ` · ${ROTULO_REDE[e.variante.rede]}` : " · Pauta"}
                  </div>
                  <small className="dica">
                    {e.publicacao.titulo} · {e.publicacao.cliente.nome} · {formatarDataHora(n.criadoEm)}
                  </small>
                  {e.comentario && <small className="dica">“{e.comentario}”</small>}
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
