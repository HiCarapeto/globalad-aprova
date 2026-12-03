import Link from "next/link";
import { ROTULO_STATUS_PAUTA, ROTULO_STATUS_VARIANTE } from "@/lib/fluxo";
import { rotuloFormato } from "@/lib/redes";
import { IconeRede } from "./icone-rede";
import type { PecaVista } from "./tipos";

export function Miniatura({ p, tamanho }: { p: PecaVista; tamanho?: number }) {
  return (
    <span className="thumb" style={tamanho ? { width: tamanho, height: tamanho } : undefined}>
      {p.miniatura ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.miniatura} alt="" loading="lazy" />
      ) : (
        <span className="ph-mini">
          <IconeRede rede={p.rede} tamanho={18} />
        </span>
      )}
      {p.video && <span className="badge">▶</span>}
    </span>
  );
}

/** Pill do status; antes da pauta aprovada, mostra o status da pauta. */
export function StatusPeca({ p }: { p: PecaVista }) {
  if (p.statusPauta !== "aprovada" && p.status === "em_producao")
    return <span className={`pill st-pauta_${p.statusPauta}`}>{ROTULO_STATUS_PAUTA[p.statusPauta]}</span>;
  return <span className={`pill st-${p.status}`}>{ROTULO_STATUS_VARIANTE[p.status]}</span>;
}

/** Linha da lista e da visão por rede. */
export function LinhaPeca({ p, mostrarCliente }: { p: PecaVista; mostrarCliente?: boolean }) {
  return (
    <Link href={p.href} className="row-peca">
      <Miniatura p={p} />
      <span className="data">
        <b>{p.dataTexto}</b>
        {p.hora}
      </span>
      <span className="ttl">
        <b>{p.titulo}</b>
        <small>
          <IconeRede rede={p.rede} tamanho={14} />
          {rotuloFormato(p.rede, p.formato)}
          {mostrarCliente && ` · ${p.cliente.nome}`}
          {p.versao ? ` · v${p.versao}` : ""}
        </small>
      </span>
      <StatusPeca p={p} />
    </Link>
  );
}
