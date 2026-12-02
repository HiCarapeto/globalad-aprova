import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { obterSessao } from "@/lib/sessao";
import { FormEntrar } from "../formularios";

export const metadata: Metadata = { title: "Entrar · Global AD Aprova" };

export default async function Entrar() {
  if (await obterSessao()) redirect("/");
  return (
    <>
      <p>Entre com o e-mail e a senha do seu acesso.</p>
      <FormEntrar />
    </>
  );
}
