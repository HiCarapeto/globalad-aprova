import type { Metadata } from "next";
import Link from "next/link";
import { AvatarCliente } from "@/componentes/avatar-cliente";
import { clientesVisiveis } from "@/lib/clientes";
import { chaveDoMes, formatarDataHora, intervaloDoMes, nomeDoMes, somarMeses } from "@/lib/datas";
import { statusGeral } from "@/lib/fluxo";
import { listarPublicacoes } from "@/lib/publicacoes";
import { ROTULO_REDE } from "@/lib/regras-clientes";
import { rotuloFormato } from "@/lib/redes";
import { exigirUsuario } from "@/lib/sessao";

export const metadata: Metadata = { title: "Publicações · Global AD Aprova" };
export const dynamic = "force-dynamic";


export default async function Publicacoes({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; cliente?: string }>;
}) {
  const usuario = await exigirUsuario(["admin", "equipe"]);
  const { mes: mesBruto, cliente } = await searchParams;
  const mes = mesBruto && intervaloDoMes(mesBruto) ? mesBruto : chaveDoMes(new Date());
  const intervalo = intervaloDoMes(mes)!;
  const [clientes, publicacoes] = await Promise.all([
    clientesVisiveis(usuario),
    listarPublicacoes(usuario, { clienteId: cliente || undefined, ...intervalo }),
  ]);
  const doMes = publicacoes.filter((p) => !p.gaveta);
  const gaveta = publicacoes.filter((p) => p.gaveta);
  const link = (m: string) => `/publicacoes?mes=${m}${cliente ? `&cliente=${cliente}` : ""}`;

  const Linha = ({ p }: { p: (typeof publicacoes)[number] }) => (
    <Link href={`/publicacoes/${p.id}`} className="usuario linha-pub">
      <div className="usuario-topo">
        <AvatarCliente nome={p.cliente.nome} cor={p.cliente.cor} />
        <div className="quem">
          <b>{p.titulo}</b>
          <small>
            {p.cliente.nome} · {p.gaveta ? "Gaveta (sem data)" : formatarDataHora(p.dataBase)}
          </small>
        </div>
        {(() => {
          const g = statusGeral(p.statusPauta, p.variantes.map((v) => v.status));
          return (
            <span className="status-geral">
              <span className={`pill st-${g.chave}`}>{g.rotulo}</span>
              {g.resumo && <small className="dica">{g.resumo}</small>}
            </span>
          );
        })()}
      </div>
      <div className="acoes">
        {p.variantes.map((v) => (
          <span key={v.rede} className="pill pill-equipe">
            {ROTULO_REDE[v.rede]} · {rotuloFormato(v.rede, v.formato)}
          </span>
        ))}
      </div>
    </Link>
  );

  return (
    <>
      <div className="titulo-linha">
        <div>
          <h1>Publicações</h1>
          <p className="sub">Pautas e peças de cada rede. O calendário, o kanban e os filtros completos chegam na etapa 7.</p>
        </div>
        <Link href={`/publicacoes/nova${cliente ? `?cliente=${cliente}` : ""}`} className="btn btn-primario">
          Nova pauta
        </Link>
      </div>

      <div className="filtros">
        <nav className="mes-nav" aria-label="Mês">
          <Link href={link(somarMeses(mes, -1))} className="btn btn-secundario btn-sm" aria-label="Mês anterior">
            ←
          </Link>
          <b>{nomeDoMes(mes)}</b>
          <Link href={link(somarMeses(mes, 1))} className="btn btn-secundario btn-sm" aria-label="Próximo mês">
            →
          </Link>
        </nav>
        <form className="filtro-cliente">
          <input type="hidden" name="mes" value={mes} />
          <select className="inp" name="cliente" defaultValue={cliente ?? ""} aria-label="Cliente">
            <option value="">Todos os clientes</option>
            {clientes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
          <button className="btn btn-secundario btn-sm">Filtrar</button>
        </form>
        <Link href="/publicacoes/lixeira" className="link-discreto">
          Lixeira
        </Link>
      </div>

      {doMes.length === 0 ? (
        <div className="bloco">
          <p className="dica">Nenhuma publicação em {nomeDoMes(mes)}.</p>
        </div>
      ) : (
        <section className="lista-usuarios" aria-label={`Publicações de ${nomeDoMes(mes)}`}>
          {doMes.map((p) => (
            <Linha key={p.id} p={p} />
          ))}
        </section>
      )}

      {gaveta.length > 0 && (
        <section style={{ marginTop: 28 }} aria-labelledby="t-gaveta">
          <h2 id="t-gaveta" className="secao">
            Gaveta
          </h2>
          <p className="dica">Conteúdos sem data, guardados para usar quando fizer sentido.</p>
          <div className="lista-usuarios" style={{ marginTop: 12 }}>
            {gaveta.map((p) => (
              <Linha key={p.id} p={p} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
