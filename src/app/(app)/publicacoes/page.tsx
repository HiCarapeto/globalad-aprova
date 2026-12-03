import type { Metadata } from "next";
import Link from "next/link";
import { lerParams, VisoesDoMes } from "@/componentes/visoes/visoes-do-mes";
import { clientesVisiveis } from "@/lib/clientes";
import { chaveDoMes, intervaloDoMes } from "@/lib/datas";
import { exigirUsuario } from "@/lib/sessao";
import { pecasDoMes } from "@/lib/visoes";

export const metadata: Metadata = { title: "Publicações · Global AD Aprova" };
export const dynamic = "force-dynamic";

export default async function Publicacoes({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const usuario = await exigirUsuario(["admin", "equipe"]);
  const params = lerParams(await searchParams, chaveDoMes(new Date()));
  const [clientes, pecas] = await Promise.all([
    clientesVisiveis(usuario),
    pecasDoMes(usuario, { ...intervaloDoMes(params.mes)!, clienteId: params.cliente }),
  ]);
  return (
    <>
      <div className="titulo-linha">
        <div>
          <h1>Publicações</h1>
          <p className="sub">Cada card é a peça de uma rede. Clique para abrir no editor.</p>
        </div>
        <div className="acoes">
          <Link href="/gaveta" className="btn btn-secundario">
            Gaveta
          </Link>
          <Link href="/publicacoes/lixeira" className="btn btn-secundario">
            Lixeira
          </Link>
          <Link href={`/publicacoes/nova${params.cliente ? `?cliente=${params.cliente}` : ""}`} className="btn btn-primario">
            Nova pauta
          </Link>
        </div>
      </div>
      <VisoesDoMes
        pecas={pecas}
        params={params}
        caminho="/publicacoes"
        lado="equipe"
        mostrarCliente={!params.cliente}
        clientes={clientes.map((c) => ({ id: c.id, nome: c.nome }))}
      />
    </>
  );
}
