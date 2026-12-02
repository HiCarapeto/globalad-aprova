import type { Metadata } from "next";
import { FormEsqueciSenha } from "../formularios";

export const metadata: Metadata = { title: "Esqueci minha senha · Global AD Aprova" };

export default function EsqueciSenha() {
  return (
    <>
      <p>Informe o e-mail do seu acesso. Vamos enviar um link para você criar uma senha nova.</p>
      <FormEsqueciSenha />
    </>
  );
}
