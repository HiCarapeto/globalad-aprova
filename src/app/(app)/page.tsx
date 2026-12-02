import Link from "next/link";
import { exigirUsuario } from "@/lib/sessao";

export default async function Inicio() {
  const usuario = await exigirUsuario();
  return (
    <>
      <h1>Olá, {usuario.nome.split(" ")[0]}</h1>
      <p className="sub">Bem-vindo ao Global AD Aprova.</p>
      <div className="bloco">
        <h2>Em construção</h2>
        <p className="dica">
          Clientes, pautas, publicações e aprovações chegam nas próximas etapas.
          {usuario.papel === "admin" && (
            <>
              {" "}
              Por enquanto, você já pode <Link href="/usuarios">convidar a equipe</Link>.
            </>
          )}
        </p>
      </div>
    </>
  );
}
