import type { Metadata } from "next";
import { exigirUsuario } from "@/lib/sessao";
import { listarUsuarios } from "@/lib/usuarios";
import { FormConvidar, LinhaUsuario } from "./componentes";

export const metadata: Metadata = { title: "Usuários · Global AD Aprova" };
export const dynamic = "force-dynamic";

export default async function Usuarios() {
  const eu = await exigirUsuario(["admin"]);
  const usuarios = await listarUsuarios();
  return (
    <>
      <h1>Usuários</h1>
      <p className="sub">
        Quem entra no Aprova. A pessoa recebe um convite por e-mail e cria a própria senha. Os clientes que cada um
        vê serão definidos aqui quando os clientes forem cadastrados.
      </p>

      <section className="bloco" aria-labelledby="t-convidar">
        <h2 id="t-convidar">Convidar</h2>
        <p className="dica">O link do convite vale por 72 horas. Se vencer, use “Reenviar convite”.</p>
        <FormConvidar />
      </section>

      <section aria-label="Lista de usuários" className="lista-usuarios">
        {usuarios.map((u) => (
          <LinhaUsuario
            key={u.id}
            u={{ id: u.id, nome: u.nome, email: u.email, papel: u.papel, status: u.status, ehVoce: u.id === eu.id }}
          />
        ))}
      </section>
    </>
  );
}
