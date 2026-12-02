import type { Metadata } from "next";
import { buscarToken } from "@/lib/tokens";
import { FormNovaSenha } from "../../formularios";
import { LinkInvalido } from "../../link-invalido";

export const metadata: Metadata = { title: "Criar senha · Global AD Aprova" };
export const dynamic = "force-dynamic";

export default async function Convite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // Só confere o link; ele é consumido quando a pessoa salva a senha
  // (assim, programas que "abrem" o link do e-mail para checar não o gastam).
  const registro = await buscarToken(token, "convite");
  if (!registro) return <LinkInvalido tipo="convite" />;
  return (
    <>
      <h2>Olá, {registro.usuario.nome.split(" ")[0]}!</h2>
      <p>
        Crie a sua senha para entrar no Aprova com <b>{registro.usuario.email}</b>.
      </p>
      <FormNovaSenha token={token} tipo="convite" email={registro.usuario.email} />
    </>
  );
}
