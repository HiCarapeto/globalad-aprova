import type { Metadata } from "next";
import Link from "next/link";
import { opcoesDePessoas } from "@/lib/clientes";
import { exigirUsuario } from "@/lib/sessao";
import { FormCliente } from "../componentes";

export const metadata: Metadata = { title: "Novo cliente · Global AD Aprova" };
export const dynamic = "force-dynamic";

export default async function NovoCliente() {
  await exigirUsuario(["admin"]);
  const { aprovadores, responsaveis } = await opcoesDePessoas();
  return (
    <>
      <p className="voltar">
        <Link href="/clientes">← Clientes</Link>
      </p>
      <h1>Novo cliente</h1>
      <p className="sub">Ao cadastrar, o sistema cria a pasta do cliente no Drive compartilhado.</p>
      <FormCliente
        cliente={{ nome: "", arroba: "", segmento: "", cor: "", site: "", cidade: "", redes: [], aprovadorId: "", responsavelId: "" }}
        aprovadores={aprovadores}
        responsaveis={responsaveis}
      />
    </>
  );
}
