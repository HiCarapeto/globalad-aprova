import Link from "next/link";
import { BotaoEnviar } from "@/componentes/formulario";
import { ROTULO_PAPEL } from "@/lib/regras-usuarios";
import { exigirUsuario } from "@/lib/sessao";
import { sair, sairDeTodos } from "./acoes";
import { Navegacao } from "./navegacao";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const usuario = await exigirUsuario();
  const itens = [{ href: "/", rotulo: "Início" }];
  if (usuario.papel !== "cliente") itens.push({ href: "/publicacoes", rotulo: "Publicações" });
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
