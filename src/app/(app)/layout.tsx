import Link from "next/link";
import { BotaoEnviar } from "@/componentes/formulario";
import { contarNaoLidas, filaDoCliente } from "@/lib/consultas-aprovacao";
import { ROTULO_PAPEL } from "@/lib/regras-usuarios";
import { exigirUsuario } from "@/lib/sessao";
import { sair, sairDeTodos } from "./acoes";
import { Navegacao } from "./navegacao";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const usuario = await exigirUsuario();
  const [naoLidas, fila] = await Promise.all([
    contarNaoLidas(usuario.id),
    usuario.papel === "cliente" ? filaDoCliente(usuario) : Promise.resolve([]),
  ]);
  const itens = [{ href: "/", rotulo: "Início" }];
  if (usuario.papel === "cliente")
    itens.push(
      { href: "/aprovar", rotulo: fila.length ? `Para aprovar (${fila.length})` : "Para aprovar" },
      { href: "/mes", rotulo: "Mês" },
    );
  if (usuario.papel !== "cliente") itens.push({ href: "/publicacoes", rotulo: "Publicações" });
  itens.push({ href: "/gaveta", rotulo: "Gaveta" });
  if (usuario.papel === "admin")
    itens.push({ href: "/clientes", rotulo: "Clientes" }, { href: "/usuarios", rotulo: "Usuários" });

  return (
    <>
      <header className="topo">
        <div className="wrap topo-in">
          <Link href="/" className="marca">
            Aprova<span>.</span>
          </Link>
          <Navegacao itens={itens} />
          <Link href="/notificacoes" className="sino" aria-label={`Notificações${naoLidas ? `: ${naoLidas} não lidas` : ""}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
              <path d="M10 20a2 2 0 0 0 4 0" />
            </svg>
            {naoLidas > 0 && <b>{naoLidas > 99 ? "99+" : naoLidas}</b>}
          </Link>
          <details className="menu-conta">
            <summary>{usuario.nome.split(" ")[0]}</summary>
            <div className="painel">
              <p>
                {usuario.nome}
                <br />
                {usuario.email} · {ROTULO_PAPEL[usuario.papel]}
              </p>
              <form action={sair}>
                <BotaoEnviar variante="secundario" pendente="Saindo…">
                  Sair
                </BotaoEnviar>
              </form>
              <form action={sairDeTodos}>
                <BotaoEnviar
                  variante="perigo"
                  pendente="Saindo…"
                  confirmar="Sair de todos os dispositivos? Você vai precisar entrar de novo em cada um."
                >
                  Sair de todos os dispositivos
                </BotaoEnviar>
              </form>
            </div>
          </details>
        </div>
      </header>
      <main className="wrap pagina">{children}</main>
    </>
  );
}
