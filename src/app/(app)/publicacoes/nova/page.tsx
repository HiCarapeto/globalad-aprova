import type { Metadata } from "next";
import Link from "next/link";
import { clientesVisiveis, opcoesDePessoas } from "@/lib/clientes";
import { exigirUsuario } from "@/lib/sessao";
import { FormPauta } from "../formulario-pauta";

export const metadata: Metadata = { title: "Nova pauta · Global AD Aprova" };
export const dynamic = "force-dynamic";

export default async function NovaPauta({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const usuario = await exigirUsuario(["admin", "equipe"]);
  const { cliente } = await searchParams;
  const [clientes, { responsaveis }] = await Promise.all([clientesVisiveis(usuario), opcoesDePessoas()]);
  return (
    <>
      <p className="voltar">
        <Link href="/publicacoes">← Publicações</Link>
      </p>
      <h1>Nova pauta</h1>
      <p className="sub">Depois de criar, o editor abre com a aba Modelo e uma aba para cada rede.</p>
      {clientes.length === 0 ? (
        <div className="bloco">
          <p className="dica">Nenhum cliente atribuído a você. Fale com o admin.</p>
        </div>
      ) : (
        <FormPauta
          inicial={{
            clienteId: cliente && clientes.some((c) => c.id === cliente) ? cliente : clientes.length === 1 ? clientes[0].id : "",
            titulo: "",
            briefing: "",
            categoria: "",
            kpi: "",
            objetivo: "",
            dataBase: "",
            gaveta: false,
            responsavelId: "",
          }}
          clientes={clientes.map((c) => ({ id: c.id, nome: c.nome, redes: c.redes }))}
          responsaveis={responsaveis.map((p) => ({ id: p.id, nome: p.nome }))}
        />
      )}
    </>
  );
}
