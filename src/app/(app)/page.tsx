import Link from "next/link";
import { AvatarCliente } from "@/componentes/avatar-cliente";
import { clientesVisiveis } from "@/lib/clientes";
import { exigirUsuario } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export default async function Inicio() {
  const usuario = await exigirUsuario();
  const clientes = await clientesVisiveis(usuario);
  const admin = usuario.papel === "admin";
  return (
    <>
      <h1>Olá, {usuario.nome.split(" ")[0]}</h1>
      <p className="sub">Bem-vindo ao Global AD Aprova.</p>

      <section aria-labelledby="t-clientes">
        <h2 id="t-clientes" className="secao">
          {usuario.papel === "cliente" ? "Suas marcas" : admin ? "Clientes" : "Seus clientes"}
        </h2>
        {clientes.length === 0 ? (
          <div className="bloco">
            <p className="dica">
              {admin ? (
                <>
                  Nenhum cliente cadastrado. <Link href="/clientes/novo">Cadastrar o primeiro</Link>.
                </>
              ) : (
                "Nenhum cliente foi atribuído a você ainda. Fale com o admin da Global AD."
              )}
            </p>
          </div>
        ) : (
          <div className="grade-clientes">
            {clientes.map((c) => (
              <div key={c.id} className="card-cliente">
                <AvatarCliente nome={c.nome} cor={c.cor} id={c.id} logo={c.logoDriveId} />
                <div>
                  <b>{admin ? <Link href={`/clientes/${c.id}`}>{c.nome}</Link> : c.nome}</b>
                  <small>{[c.arroba && `@${c.arroba}`, c.segmento].filter(Boolean).join(" · ") || "\u00a0"}</small>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="bloco" style={{ marginTop: 24 }}>
        <h2>Em construção</h2>
        <p className="dica">Pautas, publicações e aprovações chegam nas próximas etapas.</p>
      </div>
    </>
  );
}
