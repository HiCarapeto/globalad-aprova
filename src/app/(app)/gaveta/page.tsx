import type { Metadata } from "next";
import { LinhaPeca } from "@/componentes/visoes/card";
import { paraVista } from "@/componentes/visoes/visoes-do-mes";
import { exigirUsuario } from "@/lib/sessao";
import { pecasDaGaveta } from "@/lib/visoes";

export const metadata: Metadata = { title: "Gaveta · Global AD Aprova" };
export const dynamic = "force-dynamic";

export default async function Gaveta() {
  const usuario = await exigirUsuario();
  const lado = usuario.papel === "cliente" ? "cliente" : "equipe";
  const { naGaveta, emProducao } = await pecasDaGaveta(usuario);
  const pedidos = naGaveta.filter((p) => p.pedidoUso).length;
  return (
    <>
      <h1>Gaveta</h1>
      <div className="gav-intro bloco">
        <p className="dica" style={{ margin: 0 }}>
          {lado === "cliente"
            ? "Conteúdos já aprovados e sem data, guardados para usar quando fizer sentido. Abra um conteúdo e use “Pedir para usar”: a Global AD agenda a publicação."
            : "Peças aprovadas sem data. Quando o cliente pede para usar, a peça aparece no topo com o aviso; abra e use “Tirar da gaveta e agendar”."}
        </p>
      </div>

      <section aria-labelledby="t-na-gaveta">
        <div className="gav-sec">
          <h2 id="t-na-gaveta" className="secao">
            Na gaveta
          </h2>
          <span className="dica">
            {naGaveta.length} conteúdo{naGaveta.length === 1 ? "" : "s"}
            {pedidos ? ` · ${pedidos} com pedido para usar` : ""}
          </span>
        </div>
        {naGaveta.length === 0 ? (
          <p className="dica">A gaveta está vazia.</p>
        ) : (
          <div className="list">
            {naGaveta.map((p) => (
              <div key={p.id} className="gav-item">
                <LinhaPeca p={paraVista(p, lado)} mostrarCliente={lado === "equipe"} />
                {p.pedidoUso && <span className="gav-req">Pedido para usar</span>}
              </div>
            ))}
          </div>
        )}
      </section>

      {lado === "equipe" && emProducao.length > 0 && (
        <section aria-labelledby="t-gaveta-producao" style={{ marginTop: 24 }}>
          <div className="gav-sec">
            <h2 id="t-gaveta-producao" className="secao">
              Conteúdo de gaveta em andamento
            </h2>
            <span className="dica">Ainda não aprovado pelo cliente</span>
          </div>
          <div className="list">
            {emProducao.map((p) => (
              <LinhaPeca key={p.id} p={paraVista(p, lado)} mostrarCliente />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
