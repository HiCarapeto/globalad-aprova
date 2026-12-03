import type { Metadata } from "next";
import Link from "next/link";
import { Operacoes } from "@/componentes/acao";
import { publicacoesNaLixeira } from "@/lib/publicacoes";
import { exigirUsuario } from "@/lib/sessao";
import { acaoOperacaoPublicacao } from "../acoes";

export const metadata: Metadata = { title: "Lixeira · Global AD Aprova" };
export const dynamic = "force-dynamic";

export default async function Lixeira() {
  const usuario = await exigirUsuario(["admin", "equipe"]);
  const lista = await publicacoesNaLixeira(usuario);
  return (
    <>
      <p className="voltar">
        <Link href="/publicacoes">← Publicações</Link>
      </p>
      <h1>Lixeira</h1>
      <p className="sub">Publicações excluídas. Restaurar devolve tudo como estava, com as redes e as mídias.</p>
      {lista.length === 0 ? (
        <div className="bloco">
          <p className="dica">A lixeira está vazia.</p>
        </div>
      ) : (
        <div className="lista-usuarios">
          {lista.map((p) => (
            <div key={p.id} className="usuario">
              <div className="usuario-topo">
                <div className="quem">
                  <b>{p.titulo}</b>
                  <small>
                    {p.cliente.nome} · excluída em{" "}
                    {p.excluidoEm?.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}
                  </small>
                </div>
              </div>
              <Operacoes
                acao={acaoOperacaoPublicacao}
                id={p.id}
                operacoes={[{ valor: "restaurar", rotulo: "Restaurar", pendente: "Restaurando…" }]}
              />
            </div>
          ))}
        </div>
      )}
    </>
  );
}
