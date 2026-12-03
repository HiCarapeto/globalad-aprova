import Link from "next/link";
import { AvatarCliente } from "@/componentes/avatar-cliente";
import { clientesVisiveis } from "@/lib/clientes";
import { filaDoCliente, publicacoesDoCliente } from "@/lib/consultas-aprovacao";
import { statusGeral } from "@/lib/fluxo";
import { exigirUsuario } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export default async function Inicio() {
  const usuario = await exigirUsuario();
  const clientes = await clientesVisiveis(usuario);
  const admin = usuario.papel === "admin";
  const ehCliente = usuario.papel === "cliente";
  const [fila, recentes] = ehCliente ? await Promise.all([filaDoCliente(usuario), publicacoesDoCliente(usuario)]) : [[], []];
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

      {ehCliente && (
        <>
          <section className="bloco destaque" style={{ marginTop: 24 }} aria-labelledby="t-fila">
            <h2 id="t-fila">{fila.length ? `${fila.length} para aprovar` : "Nada para aprovar agora"}</h2>
            <p className="dica">
              {fila.length
                ? "Pautas e peças que a Global AD enviou para você decidir, uma publicação por vez."
                : "Quando a Global AD enviar algo, você recebe um e-mail."}
            </p>
            {fila.length > 0 && (
              <Link href="/aprovar" className="btn btn-primario">
                Começar a aprovar
              </Link>
            )}
          </section>
          {recentes.length > 0 && (
            <section style={{ marginTop: 24 }} aria-labelledby="t-recentes">
              <h2 id="t-recentes" className="secao">
                Recentes
              </h2>
              <div className="lista-usuarios" style={{ marginTop: 12 }}>
                {recentes.map((r) => {
                  const g = statusGeral(r.statusPauta, r.variantes.map((v) => v.status));
                  return (
                    <Link key={r.id} href={`/p/${r.id}`} className="usuario linha-pub">
                      <div className="usuario-topo">
                        <div className="quem">
                          <b>{r.titulo}</b>
                          <small>{r.cliente.nome}</small>
                        </div>
                        <span className={`pill st-${g.chave}`}>{g.rotulo}</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
      {!ehCliente && (
        <div className="bloco" style={{ marginTop: 24 }}>
          <h2>Publicações</h2>
          <p className="dica">
            Crie pautas e envie para aprovação em <Link href="/publicacoes">Publicações</Link>. O calendário e o kanban chegam na etapa 7.
          </p>
        </div>
      )}
    </>
  );
}
