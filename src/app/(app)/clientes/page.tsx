import type { Metadata } from "next";
import Link from "next/link";
import { AvatarCliente } from "@/componentes/avatar-cliente";
import { clientesExcluidos, clientesVisiveis } from "@/lib/clientes";
import { conferirDrive, driveConfigurado, linkDaPasta } from "@/lib/google/drive";
import { ROTULO_REDE } from "@/lib/regras-clientes";
import { exigirUsuario } from "@/lib/sessao";
import { AcoesCliente } from "./componentes";

export const metadata: Metadata = { title: "Clientes · Global AD Aprova" };
export const dynamic = "force-dynamic";

async function estadoDoDrive(): Promise<{ ok: boolean; texto: string }> {
  if (!driveConfigurado())
    return { ok: false, texto: "Google Drive não configurado: os clientes são salvos, mas sem pasta. Veja docs/deploy.md." };
  try {
    const drive = await conferirDrive();
    return { ok: true, texto: `Google Drive conectado: as pastas dos clientes ficam em “${drive.name}”.` };
  } catch (e) {
    return { ok: false, texto: (e as Error).message };
  }
}

export default async function Clientes() {
  const eu = await exigirUsuario(["admin"]);
  const [clientes, lixeira, drive] = await Promise.all([clientesVisiveis(eu), clientesExcluidos(), estadoDoDrive()]);

  return (
    <>
      <div className="titulo-linha">
        <div>
          <h1>Clientes</h1>
          <p className="sub">Cada cliente tem uma pasta no Drive compartilhado, onde ficam as imagens e os vídeos.</p>
        </div>
        <Link href="/clientes/novo" className="btn btn-primario">
          Novo cliente
        </Link>
      </div>

      <p className={`msg ${drive.ok ? "msg-ok" : "msg-erro"}`} role="status" style={{ marginBottom: 20 }}>
        {drive.texto}
      </p>

      {clientes.length === 0 ? (
        <div className="bloco">
          <h2>Nenhum cliente ainda</h2>
          <p className="dica">
            Comece por <Link href="/clientes/novo">cadastrar o primeiro cliente</Link>.
          </p>
        </div>
      ) : (
        <section className="lista-usuarios" aria-label="Clientes">
          {clientes.map((c) => (
            <div key={c.id} className="usuario">
              <div className="usuario-topo">
                <AvatarCliente nome={c.nome} cor={c.cor} id={c.id} logo={c.logoDriveId} />
                <div className="quem">
                  <b>
                    <Link href={`/clientes/${c.id}`}>{c.nome}</Link>
                  </b>
                  <small>
                    {[c.arroba && `@${c.arroba}`, c.segmento, c.cidade].filter(Boolean).join(" · ") || "Sem detalhes"}
                  </small>
                </div>
                {c.redes.map((r) => (
                  <span key={r} className="pill pill-equipe">
                    {ROTULO_REDE[r]}
                  </span>
                ))}
              </div>
              <p className="dica">
                Aprovador: {c.aprovador?.nome ?? "não definido"} · Responsável: {c.responsavel?.nome ?? "não definido"}
                {c.pastaDriveId && (
                  <>
                    {" · "}
                    <a href={linkDaPasta(c.pastaDriveId)} target="_blank" rel="noreferrer">
                      Abrir pasta no Drive
                    </a>
                  </>
                )}
              </p>
              <AcoesCliente id={c.id} nome={c.nome} semPasta={!c.pastaDriveId} />
            </div>
          ))}
        </section>
      )}

      {lixeira.length > 0 && (
        <section className="bloco" style={{ marginTop: 28 }} aria-labelledby="t-lixeira">
          <h2 id="t-lixeira">Lixeira</h2>
          <p className="dica">Clientes excluídos. Restaurar devolve o cliente com tudo como estava.</p>
          <div className="lista-usuarios" style={{ marginTop: 12 }}>
            {lixeira.map((c) => (
              <div key={c.id} className="usuario">
                <div className="usuario-topo">
                  <AvatarCliente nome={c.nome} cor={c.cor} id={c.id} logo={c.logoDriveId} />
                  <div className="quem">
                    <b>{c.nome}</b>
                    <small>Excluído em {c.excluidoEm?.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</small>
                  </div>
                </div>
                <AcoesCliente id={c.id} nome={c.nome} naLixeira />
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
