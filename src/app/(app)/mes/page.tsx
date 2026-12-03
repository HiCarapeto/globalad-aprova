import type { Metadata } from "next";
import { lerParams, VisoesDoMes } from "@/componentes/visoes/visoes-do-mes";
import { clientesVisiveis } from "@/lib/clientes";
import { chaveDoMes, intervaloDoMes } from "@/lib/datas";
import { exigirUsuario } from "@/lib/sessao";
import { pecasDoMes } from "@/lib/visoes";

export const metadata: Metadata = { title: "Mês · Global AD Aprova" };
export const dynamic = "force-dynamic";

/** O mês do cliente: as peças já enviadas pela Global AD, nos cinco modos. */
export default async function Mes({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const usuario = await exigirUsuario(["cliente"]);
  const params = lerParams(await searchParams, chaveDoMes(new Date()));
  const [clientes, pecas] = await Promise.all([
    clientesVisiveis(usuario),
    pecasDoMes(usuario, { ...intervaloDoMes(params.mes)!, clienteId: params.cliente }),
  ]);
  return (
    <>
      <h1>Mês</h1>
      <p className="sub">Os conteúdos que a Global AD já enviou, com o status de cada rede.</p>
      <VisoesDoMes
        pecas={pecas}
        params={params}
        caminho="/mes"
        lado="cliente"
        mostrarCliente={clientes.length > 1 && !params.cliente}
        clientes={clientes.map((c) => ({ id: c.id, nome: c.nome }))}
      />
    </>
  );
}
