import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AvatarCliente } from "@/componentes/avatar-cliente";
import { EnviarArquivos } from "@/componentes/enviar-arquivos";
import { obterCliente, opcoesDePessoas } from "@/lib/clientes";
import { linkDaPasta } from "@/lib/google/drive";
import { exigirUsuario } from "@/lib/sessao";
import { AcoesCliente, FormCliente } from "../componentes";

export const metadata: Metadata = { title: "Cliente · Global AD Aprova" };
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditarCliente({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ aviso?: string }>;
}) {
  await exigirUsuario(["admin"]);
  const { id } = await params;
  const { aviso } = await searchParams;
  if (!UUID.test(id)) notFound();
  const [cliente, { aprovadores, responsaveis }] = await Promise.all([obterCliente(id), opcoesDePessoas()]);
  if (!cliente) notFound();

  return (
    <>
      <p className="voltar">
        <Link href="/clientes">← Clientes</Link>
      </p>
      <div className="titulo-linha">
        <AvatarCliente nome={cliente.nome} cor={cliente.cor} id={cliente.id} logo={cliente.logoDriveId} />
        <div style={{ flex: 1 }}>
          <h1>{cliente.nome}</h1>
          <p className="sub">
            {cliente.pastaDriveId ? (
              <a href={linkDaPasta(cliente.pastaDriveId)} target="_blank" rel="noreferrer">
                Abrir a pasta no Drive
              </a>
            ) : (
              "Este cliente ainda não tem pasta no Drive."
            )}
          </p>
        </div>
      </div>
      <FormCliente
        cliente={{
          id: cliente.id,
          nome: cliente.nome,
          arroba: cliente.arroba ?? "",
          segmento: cliente.segmento ?? "",
          cor: cliente.cor ?? "",
          site: cliente.site ?? "",
          cidade: cliente.cidade ?? "",
          redes: cliente.redes,
          aprovadorId: cliente.aprovadorId ?? "",
          responsavelId: cliente.responsavelId ?? "",
        }}
        aprovadores={aprovadores}
        responsaveis={responsaveis}
        avisoInicial={aviso}
      />
      <section className="bloco" aria-labelledby="t-logo">
        <h2 id="t-logo">Logo</h2>
        <p className="dica">Imagem até 5 MB, de preferência quadrada. Fica na pasta do cliente no Drive.</p>
        <div className="acoes" style={{ alignItems: "center", marginTop: 8 }}>
          <AvatarCliente nome={cliente.nome} cor={cliente.cor} id={cliente.id} logo={cliente.logoDriveId} />
          <EnviarArquivos
            destino={{ destino: "logo", clienteId: cliente.id }}
            multiplo={false}
            aceita="image/*"
            rotulo={cliente.logoDriveId ? "Trocar logo" : "+ Enviar logo"}
          />
        </div>
      </section>
      <section className="bloco" aria-label="Outras ações">
        <h2>Outras ações</h2>
        <AcoesCliente id={cliente.id} nome={cliente.nome} semPasta={!cliente.pastaDriveId} />
      </section>
    </>
  );
}
