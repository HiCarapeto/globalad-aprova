import type { Metadata } from "next";
import { buscarToken } from "@/lib/tokens";
import { FormNovaSenha } from "../../formularios";
import { LinkInvalido } from "../../link-invalido";

export const metadata: Metadata = { title: "Nova senha · Global AD Aprova" };
export const dynamic = "force-dynamic";

export default async function Redefinir({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const registro = await buscarToken(token, "redefinicao");
  if (!registro) return <LinkInvalido tipo="redefinicao" />;
  return (
    <>
      <h2>Nova senha</h2>
      <p>
        Crie uma senha nova para <b>{registro.usuario.email}</b>. Ao salvar, você sai de todos os outros dispositivos.
      </p>
      <FormNovaSenha token={token} tipo="redefinicao" email={registro.usuario.email} />
    </>
  );
}
