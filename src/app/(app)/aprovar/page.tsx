import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { filaDoCliente } from "@/lib/consultas-aprovacao";
import { exigirUsuario } from "@/lib/sessao";

export const metadata: Metadata = { title: "Para aprovar · Global AD Aprova" };
export const dynamic = "force-dynamic";

/** Fila do cliente: abre a primeira publicação esperando decisão. */
export default async function ParaAprovar() {
  const usuario = await exigirUsuario();
  const fila = await filaDoCliente(usuario);
  if (fila.length > 0) redirect(`/p/${fila[0].id}`);
  return (
    <>
      <h1>Para aprovar</h1>
      <div className="bloco">
        <h2>Tudo em dia</h2>
        <p className="dica">
          Nada esperando a sua aprovação agora. Quando a Global AD enviar algo, você recebe um e-mail.{" "}
          <Link href="/">Voltar ao início</Link>.
        </p>
      </div>
    </>
  );
}
