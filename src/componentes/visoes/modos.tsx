import Link from "next/link";
import type { Rede, StatusVariante } from "@/generated/prisma/enums";
import { FUSO } from "@/lib/datas";
import { ROTULO_STATUS_VARIANTE } from "@/lib/fluxo";
import { REDES, ROTULO_REDE } from "@/lib/regras-clientes";
import { rotuloFormato } from "@/lib/redes";
import { LinhaPeca, Miniatura, StatusPeca } from "./card";
import { IconeRede } from "./icone-rede";
import type { PecaVista } from "./tipos";

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function diaDoMes(iso: string) {
  return Number(new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, day: "numeric" }).format(new Date(iso)));
}

/** Calendário do mês (semana começando no domingo). */
export function Calendario({ pecas, mes, mostrarCliente }: { pecas: PecaVista[]; mes: string; mostrarCliente?: boolean }) {
  const [ano, m] = mes.split("-").map(Number);
  const primeiro = new Date(Date.UTC(ano, m - 1, 1)).getUTCDay();
  const dias = new Date(Date.UTC(ano, m, 0)).getUTCDate();
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(new Date());
  const celulas: (number | null)[] = [...Array(primeiro).fill(null), ...Array.from({ length: dias }, (_, i) => i + 1)];
  while (celulas.length % 7) celulas.push(null);
  const doDia = (d: number) => pecas.filter((p) => p.data && diaDoMes(p.data) === d);
  return (
    <div className="cal-wrap">
      <div className="cal" role="grid" aria-label="Calendário do mês">
        {DIAS.map((d) => (
          <div key={d} className="dow" role="columnheader">
            {d}
          </div>
        ))}
        {celulas.map((d, i) =>
          d === null ? (
            <div key={`v${i}`} className="day out" />
          ) : (
            <div
              key={d}
              className={`day${hoje === `${mes}-${String(d).padStart(2, "0")}` ? " today" : ""}`}
              role="gridcell"
            >
              <span className="dn">{d}</span>
              {doDia(d).map((p) => (
                <Link key={p.id} href={p.href} className={`chip st-${p.status}`} title={`${p.titulo} · ${ROTULO_REDE[p.rede]} · ${p.hora}`}>
                  <IconeRede rede={p.rede} tamanho={13} />
                  <span>
                    {p.hora} {mostrarCliente ? `${p.cliente.nome}: ` : ""}
                    {p.titulo}
                  </span>
                </Link>
              ))}
            </div>
          ),
        )}
      </div>
    </div>
  );
}

const COR_BARRA: Partial<Record<StatusVariante, string>> = {
  standby: "var(--sb)",
  gaveta: "var(--gav)",
  publicada: "var(--pub)",
  aprovada: "var(--ok)",
  em_aprovacao: "var(--wait)",
  ajuste_solicitado: "var(--adj)",
  em_producao: "var(--prod)",
  reprovada: "var(--rej)",
  cancelada: "var(--can)",
};

/** Uma coluna por rede, com a barra de status. */
export function PorRede({ pecas, mostrarCliente }: { pecas: PecaVista[]; mostrarCliente?: boolean }) {
  const redes = REDES.filter((r) => pecas.some((p) => p.rede === r));
  return (
    <div className="bynet">
      {redes.map((r) => {
        const l = pecas.filter((p) => p.rede === r);
        return (
          <section key={r} className="netcol" aria-label={ROTULO_REDE[r]}>
            <div className="netcol-h">
              <IconeRede rede={r} tamanho={24} />
              <b>{ROTULO_REDE[r]}</b>
              <span className="mono">
                {l.length} peça{l.length === 1 ? "" : "s"}
              </span>
            </div>
            <div className="bar">
              {(Object.keys(COR_BARRA) as StatusVariante[]).map((st) => {
                const n = l.filter((p) => p.status === st).length;
                return n ? <i key={st} style={{ width: `${(n / l.length) * 100}%`, background: COR_BARRA[st] }} title={`${ROTULO_STATUS_VARIANTE[st]}: ${n}`} /> : null;
              })}
            </div>
            {l.map((p) => (
              <Link key={p.id} href={p.href} className="ncard">
                <Miniatura p={p} tamanho={44} />
                <div style={{ minWidth: 0 }}>
                  <b>{p.titulo}</b>
                  <small>
                    <span className="mono">{p.dataTexto}</span> · {rotuloFormato(p.rede, p.formato)}
                    {mostrarCliente && ` · ${p.cliente.nome}`} <StatusPeca p={p} />
                  </small>
                </div>
              </Link>
            ))}
          </section>
        );
      })}
    </div>
  );
}

/** Grade do feed: o mais recente no topo, como no perfil da rede. */
export function Grade({ pecas, rede }: { pecas: PecaVista[]; rede: Rede | null }) {
  return (
    <>
      <div className="feedgrid">
        {[...pecas].reverse().map((p) => (
          <Link key={p.id} href={p.href} className="gcell" aria-label={p.titulo}>
            {p.miniatura ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.miniatura} alt="" loading="lazy" />
            ) : (
              <span className="ph-mini">{p.titulo}</span>
            )}
            <span className="nt">
              <IconeRede rede={p.rede} tamanho={13} />
              {p.dataTexto}
            </span>
            <StatusPeca p={p} />
          </Link>
        ))}
      </div>
      <p className="dica" style={{ textAlign: "center" }}>
        Grade do mês na ordem do feed{rede ? ` do ${ROTULO_REDE[rede]}` : ""}: o mais recente fica no topo.
        {!rede && " Escolha uma rede acima para ver só o feed dela."}
      </p>
    </>
  );
}

export function Lista({ pecas, mostrarCliente }: { pecas: PecaVista[]; mostrarCliente?: boolean }) {
  return (
    <div className="list">
      {pecas.map((p) => (
        <LinhaPeca key={p.id} p={p} mostrarCliente={mostrarCliente} />
      ))}
    </div>
  );
}
