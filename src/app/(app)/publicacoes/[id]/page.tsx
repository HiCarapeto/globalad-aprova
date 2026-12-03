import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Operacoes } from "@/componentes/acao";
import { AvatarCliente } from "@/componentes/avatar-cliente";
import { EnviarArquivos } from "@/componentes/enviar-arquivos";
import { PainelPrevia, ProvedorPrevia, type PreviaRede } from "@/componentes/simulacoes/previa";
import { opcoesDePessoas } from "@/lib/clientes";
import { formatarDataHora, paraCampoLocal } from "@/lib/datas";
import { obterPublicacaoCompleta, publicacaoEditavel } from "@/lib/publicacoes";
import { REDES, ROTULO_REDE } from "@/lib/regras-clientes";
import { exigirUsuario } from "@/lib/sessao";
import { acaoOperacaoPublicacao } from "../acoes";
import { FormPauta } from "../formulario-pauta";
import { FormModelo, FormVariante, Midias, type MidiaVista } from "./editor";
import { IncluirRede } from "./incluir-rede";

export const metadata: Metadata = { title: "Publicação · Global AD Aprova" };
export const dynamic = "force-dynamic";

function tamanho(bytes: bigint) {
  const n = Number(bytes);
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(1).replace(".", ",")} GB`;
  if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(1).replace(".", ",")} MB`;
  return `${Math.max(1, Math.round(n / 1024))} KB`;
}

export default async function EditorPublicacao({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ aba?: string }>;
}) {
  const usuario = await exigirUsuario(["admin", "equipe"]);
  const { id } = await params;
  const { aba = "modelo" } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !(await publicacaoEditavel(usuario, id))) notFound();
  const p = await obterPublicacaoCompleta(id);
  if (!p) notFound();

  const vista = (m: (typeof p.midias)[number]): MidiaVista => ({
    id: m.id,
    nome: m.nome,
    tipo: m.tipo,
    tamanho: tamanho(m.tamanho),
  });
  const midiasModelo = p.midias.filter((m) => !m.varianteId && m.uso === "peca").map(vista);
  const redes = p.variantes.map((v) => v.rede);
  const disponiveis = REDES.filter((r) => !redes.includes(r));
  const variante = p.variantes.find((v) => v.rede === aba);
  const abaAtual = variante ? aba : aba === "pauta" ? "pauta" : "modelo";
  const { responsaveis } = abaAtual === "pauta" ? await opcoesDePessoas() : { responsaveis: [] };
  // Prévia: cada rede com a herança do Modelo já aplicada (o que está salvo)
  const url = (m: (typeof p.midias)[number]) => `/api/midias/${m.id}`;
  const previas: PreviaRede[] = p.variantes.map((v) => {
    const proprias = p.midias.filter((m) => m.varianteId === v.id && m.uso === "peca");
    const capa = p.midias.find((m) => m.varianteId === v.id && m.uso === "capa");
    const usadas = proprias.length ? proprias : p.midias.filter((m) => !m.varianteId && m.uso === "peca");
    return {
      herdaLegenda: v.legenda === null,
      herdaData: !v.dataPublicacao,
      dataBase: p.dataBase?.toISOString() ?? null,
      dados: {
        rede: v.rede,
        formato: v.formato,
        titulo: v.titulo ?? "",
        legenda: v.legenda ?? p.legendaModelo,
        subtitulo: v.subtitulo ?? "",
        enqueteOpcoes: v.enqueteOpcoes,
        enqueteDias: v.enqueteDias,
        cta: v.cta ?? "",
        link: v.link ?? "",
        impulsionar: v.impulsionar,
        data: (v.dataPublicacao ?? p.dataBase)?.toISOString() ?? null,
        midias: usadas.map((m) =>
          m.tipo === "video"
            ? { tipo: "video" as const, src: url(m), poster: `${capa ? url(capa) : url(m)}?miniatura=1` }
            : { tipo: "imagem" as const, src: `${url(m)}?miniatura=1` },
        ),
        cliente: {
          nome: p.cliente.nome,
          arroba: p.cliente.arroba,
          cor: p.cliente.cor,
          logoUrl: p.cliente.logoDriveId ? `/api/clientes/${p.cliente.id}/logo?v=${encodeURIComponent(p.cliente.logoDriveId)}` : null,
          site: p.cliente.site,
          cidade: p.cliente.cidade,
        },
      },
    };
  });

  const abas = [
    { chave: "pauta", rotulo: "Pauta" },
    { chave: "modelo", rotulo: "Modelo" },
    ...p.variantes.map((v) => ({ chave: v.rede, rotulo: ROTULO_REDE[v.rede] })),
  ];

  return (
    <>
      <p className="voltar">
        <Link href="/publicacoes">← Publicações</Link>
      </p>
      <div className="titulo-linha">
        <AvatarCliente nome={p.cliente.nome} cor={p.cliente.cor} id={p.cliente.id} logo={p.cliente.logoDriveId} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 className="titulo-pub">{p.titulo}</h1>
          <p className="sub">
            {p.cliente.nome} · {p.gaveta ? "Gaveta (sem data)" : formatarDataHora(p.dataBase)}
            {p.responsavel && ` · Responsável: ${p.responsavel.nome}`}
          </p>
        </div>
        <Operacoes
          acao={acaoOperacaoPublicacao}
          id={p.id}
          operacoes={[
            { valor: "duplicar", rotulo: "Duplicar", pendente: "Duplicando…" },
            {
              valor: "excluir",
              rotulo: "Mover para a lixeira",
              pendente: "Movendo…",
              variante: "perigo",
              confirmar: `Mover “${p.titulo}” para a lixeira? Dá para restaurar depois.`,
            },
          ]}
        />
      </div>

      <nav className="abas" aria-label="Partes da publicação">
        {abas.map((a) => (
          <Link key={a.chave} href={`/publicacoes/${p.id}?aba=${a.chave}`} aria-current={abaAtual === a.chave ? "page" : undefined}>
            {a.rotulo}
          </Link>
        ))}
        <IncluirRede id={p.id} disponiveis={disponiveis} />
      </nav>

      <ProvedorPrevia>
      <div className="editor-grade">
        <div className="bloco">
          {abaAtual === "pauta" && (
            <FormPauta
              inicial={{
                id: p.id,
                clienteId: p.clienteId,
                titulo: p.titulo,
                briefing: p.briefing ?? "",
                categoria: p.categoria ?? "",
                kpi: p.kpi ?? "",
                objetivo: p.objetivo ?? "",
                dataBase: paraCampoLocal(p.dataBase),
                gaveta: p.gaveta,
                responsavelId: p.responsavelId ?? "",
              }}
              responsaveis={responsaveis.map((r) => ({ id: r.id, nome: r.nome }))}
            />
          )}

          {abaAtual === "modelo" && (
            <>
              <FormModelo
                id={p.id}
                redes={redes}
                legendaModelo={p.legendaModelo}
                recadoCliente={p.recadoCliente ?? ""}
                notaInterna={p.notaInterna ?? ""}
              />
              <section className="bloco-midia" aria-label="Mídia-modelo">
                <h3>Mídia-modelo</h3>
                <p className="dica">Usada por todas as redes que não tiverem mídia própria. A ordem aqui é a ordem do carrossel.</p>
                <Midias midias={midiasModelo} vazioTexto="Nenhuma mídia ainda." />
                <EnviarArquivos destino={{ destino: "publicacao", publicacaoId: p.id, varianteId: null, uso: "peca" }} />
              </section>
            </>
          )}

          {variante && (
            <FormVariante
              key={variante.id}
              v={{
                id: variante.id,
                publicacaoId: p.id,
                rede: variante.rede,
                formato: variante.formato,
                titulo: variante.titulo ?? "",
                legenda: variante.legenda,
                dataPublicacao: paraCampoLocal(variante.dataPublicacao),
                cta: variante.cta ?? "",
                link: variante.link ?? "",
                subtitulo: variante.subtitulo ?? "",
                enqueteOpcoes: variante.enqueteOpcoes.join("\n"),
                enqueteDias: variante.enqueteDias ? String(variante.enqueteDias) : "",
                impulsionar: variante.impulsionar,
                impulsoValor: variante.impulsoValor ? variante.impulsoValor.toString().replace(".", ",") : "",
                impulsoDias: variante.impulsoDias ? String(variante.impulsoDias) : "",
                linkDrive: variante.linkDrive ?? "",
                podeRemover: p.variantes.length > 1 && !["aprovada", "publicada"].includes(variante.status),
              }}
              legendaModelo={p.legendaModelo}
              dataBaseTexto={p.gaveta ? "sem data" : formatarDataHora(p.dataBase)}
              midiasProprias={p.midias.filter((m) => m.varianteId === variante.id && m.uso === "peca").map(vista)}
              midiasModelo={midiasModelo}
              capa={p.midias.filter((m) => m.varianteId === variante.id && m.uso === "capa").map(vista)}
            />
          )}
        </div>

        <aside className="bloco previa" aria-label="Prévia">
          <h2>Prévia</h2>
          <p className="dica">Como o cliente vai ver. Atualiza enquanto você digita; salve para não perder.</p>
          <PainelPrevia
            key={abaAtual}
            redes={previas}
            redeInicial={variante?.rede ?? previas[0]?.dados.rede ?? "instagram"}
            rotulos={ROTULO_REDE}
            legendaModelo={p.legendaModelo}
          />
          {p.briefing && (
            <>
              <h3>Briefing</h3>
              <p className="texto-livre">{p.briefing}</p>
            </>
          )}
          {p.notaInterna && (
            <>
              <h3>Nota interna</h3>
              <p className="texto-livre nota">{p.notaInterna}</p>
            </>
          )}
        </aside>
      </div>
      </ProvedorPrevia>
    </>
  );
}
