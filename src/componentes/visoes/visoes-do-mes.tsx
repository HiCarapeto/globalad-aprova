import Link from "next/link";
import type { Rede, StatusVariante } from "@/generated/prisma/enums";
import { FUSO, nomeDoMes, somarMeses } from "@/lib/datas";
import { acoesDaVariante, proximoStatus, ROTULO_STATUS_VARIANTE, type AcaoVariante } from "@/lib/fluxo";
import { REDES, ROTULO_REDE } from "@/lib/regras-clientes";
import type { Peca } from "@/lib/visoes";
import { IconeRede } from "./icone-rede";
import { Kanban } from "./kanban";
import { Calendario, Grade, Lista, PorRede } from "./modos";
import type { Alvo, PecaVista } from "./tipos";

export const MODOS = [
  ["calendario", "Calendário"],
  ["kanban", "Kanban"],
  ["rede", "Por rede"],
  ["grade", "Grade"],
  ["lista", "Lista"],
] as const;
export type Modo = (typeof MODOS)[number][0];

const fmtDia = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit" });
const fmtHora = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" });

export function paraVista(p: Peca, lado: "equipe" | "cliente"): PecaVista {
  return {
    id: p.id,
    publicacaoId: p.publicacaoId,
    titulo: p.titulo,
    rede: p.rede,
    formato: p.formato,
    status: p.status,
    statusPauta: p.statusPauta,
    data: p.data?.toISOString() ?? null,
    dataTexto: p.data ? fmtDia.format(p.data) : "Sem data",
    hora: p.data ? fmtHora.format(p.data) : "",
    cliente: p.cliente,
    miniatura: p.miniatura,
    video: p.video,
    versao: p.versao,
    nota: p.nota,
    pedidoUso: p.pedidoUso,
    href: lado === "equipe" ? `/publicacoes/${p.publicacaoId}?aba=${p.rede}` : `/p/${p.publicacaoId}`,
  };
}

const PRECISA_ABRIR: AcaoVariante[] = ["aprovar_em_nome", "agendar"];

/** Para cada peça, os status para onde a equipe pode arrastar e a ação correspondente. */
export function alvosDoKanban(pecas: Peca[]): Record<string, Partial<Record<StatusVariante, Alvo>>> {
  const r: Record<string, Partial<Record<StatusVariante, Alvo>>> = {};
  for (const p of pecas) {
    const acoes = acoesDaVariante(p.status, "equipe", {
      pautaAprovada: p.statusPauta === "aprovada",
      alteracoesNaoEnviadas: false,
      jaEnviada: p.versao !== null,
    });
    const alvos: Partial<Record<StatusVariante, Alvo>> = {};
    for (const a of acoes) {
      const destino = proximoStatus(p.status, a, { gaveta: p.gaveta && !p.data, anterior: p.antesDoStandby });
      if (destino === p.status || alvos[destino]) continue;
      alvos[destino] = {
        acao: a,
        abrir: PRECISA_ABRIR.includes(a),
        confirmar: a === "cancelar" ? `Cancelar “${p.titulo}” em ${ROTULO_REDE[p.rede]}? Não dá para desfazer.` : undefined,
      };
    }
    r[p.id] = alvos;
  }
  return r;
}

type Params = { mes: string; modo: Modo; rede: Rede | null; status: StatusVariante | null; cliente?: string };

/** Navegação do mês, modos, filtro por rede e por status, e o modo escolhido. */
export function VisoesDoMes({
  pecas,
  params,
  caminho,
  lado,
  mostrarCliente,
  clientes,
}: {
  pecas: Peca[];
  params: Params;
  caminho: string;
  lado: "equipe" | "cliente";
  mostrarCliente?: boolean;
  clientes?: { id: string; nome: string }[];
}) {
  const link = (mudar: Partial<Params>) => {
    const p = { ...params, ...mudar };
    const q = new URLSearchParams({ mes: p.mes, modo: p.modo });
    if (p.rede) q.set("rede", p.rede);
    if (p.status) q.set("status", p.status);
    if (p.cliente) q.set("cliente", p.cliente);
    return `${caminho}?${q}`;
  };
  const daRede = params.rede ? pecas.filter((p) => p.rede === params.rede) : pecas;
  const filtradas = params.status && params.modo !== "kanban" ? daRede.filter((p) => p.status === params.status) : daRede;
  const vistas = filtradas.map((p) => paraVista(p, lado));
  const redes = REDES.filter((r) => pecas.some((p) => p.rede === r));
  const statusPresentes = (Object.keys(ROTULO_STATUS_VARIANTE) as StatusVariante[]).filter((s) => daRede.some((p) => p.status === s));
  const sempre = params.modo === "calendario" || params.modo === "kanban";

  return (
    <div className="visoes">
      <div className="toolbar">
        <nav className="mes-nav" aria-label="Mês">
          <Link href={link({ mes: somarMeses(params.mes, -1) })} className="btn btn-secundario btn-sm" aria-label="Mês anterior">
            ←
          </Link>
          <b>{nomeDoMes(params.mes)}</b>
          <Link href={link({ mes: somarMeses(params.mes, 1) })} className="btn btn-secundario btn-sm" aria-label="Próximo mês">
            →
          </Link>
        </nav>
        <div className="seg" role="group" aria-label="Visualização">
          {MODOS.map(([k, rotulo]) => (
            <Link key={k} href={link({ modo: k })} aria-current={params.modo === k ? "page" : undefined}>
              {rotulo}
            </Link>
          ))}
        </div>
        {clientes && clientes.length > 1 && (
          <form className="filtro-cliente" action={caminho}>
            <input type="hidden" name="mes" value={params.mes} />
            <input type="hidden" name="modo" value={params.modo} />
            <select className="inp" name="cliente" defaultValue={params.cliente ?? ""} aria-label="Cliente">
              <option value="">Todos os clientes</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
            <button className="btn btn-secundario btn-sm">Filtrar</button>
          </form>
        )}
      </div>

      {redes.length > 0 && (
        <div className="netbar" role="group" aria-label="Filtrar por rede">
          <Link href={link({ rede: null })} className="nb-btn" aria-current={!params.rede ? "true" : undefined}>
            <span>Todas as redes</span>
            <b>{pecas.length}</b>
          </Link>
          {redes.map((r) => {
            const l = pecas.filter((p) => p.rede === r);
            const pend = l.filter((p) => p.status === "em_aprovacao").length;
            return (
              <Link key={r} href={link({ rede: r })} className="nb-btn" aria-current={params.rede === r ? "true" : undefined} aria-label={ROTULO_REDE[r]}>
                <IconeRede rede={r} tamanho={18} />
                <span>{ROTULO_REDE[r]}</span>
                <b>{l.length}</b>
                {pend > 0 && (
                  <span className="pend" title="Em aprovação">
                    {pend} pend.
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      )}

      {statusPresentes.length > 0 && params.modo !== "kanban" && (
        <div className="summary" role="group" aria-label="Filtrar por status">
          {statusPresentes.map((s) => (
            <Link
              key={s}
              href={link({ status: params.status === s ? null : s })}
              className={`sum st-cor-${s}`}
              aria-current={params.status === s ? "true" : undefined}
            >
              <span>
                <i />
                {ROTULO_STATUS_VARIANTE[s]}
              </span>
              <b>{daRede.filter((p) => p.status === s).length}</b>
            </Link>
          ))}
          {params.status && (
            <Link href={link({ status: null })} className="btn btn-secundario btn-sm">
              ✕ Limpar filtro
            </Link>
          )}
        </div>
      )}

      {!sempre && vistas.length === 0 ? (
        <div className="vazio">
          <h3>{pecas.length ? "Nada com esse filtro" : `Nada em ${nomeDoMes(params.mes)}`}</h3>
          <p className="dica">
            {pecas.length
              ? "Troque a rede ou o status para ver as outras peças do mês."
              : lado === "equipe"
                ? "Crie uma pauta em “Nova pauta” para planejar o mês."
                : "Quando a Global AD enviar os conteúdos do mês, eles aparecem aqui."}
          </p>
        </div>
      ) : params.modo === "calendario" ? (
        <Calendario pecas={vistas} mes={params.mes} mostrarCliente={mostrarCliente} />
      ) : params.modo === "kanban" ? (
        <Kanban pecas={vistas} alvos={lado === "equipe" ? alvosDoKanban(params.rede ? daRede : pecas) : {}} lado={lado} mostrarCliente={mostrarCliente} />
      ) : params.modo === "rede" ? (
        <PorRede pecas={vistas} mostrarCliente={mostrarCliente} />
      ) : params.modo === "grade" ? (
        <Grade pecas={vistas} rede={params.rede} />
      ) : (
        <Lista pecas={vistas} mostrarCliente={mostrarCliente} />
      )}
    </div>
  );
}

/** Lê os parâmetros da página (com valores padrão seguros). */
export function lerParams(sp: Record<string, string | undefined>, mesAtual: string): Params {
  const modo = (MODOS.map((m) => m[0]) as string[]).includes(sp.modo ?? "") ? (sp.modo as Modo) : "calendario";
  const rede = REDES.includes(sp.rede as Rede) ? (sp.rede as Rede) : null;
  const status = sp.status && sp.status in ROTULO_STATUS_VARIANTE ? (sp.status as StatusVariante) : null;
  const mes = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.mes ?? "") ? sp.mes! : mesAtual;
  return { mes, modo, rede, status, cliente: sp.cliente || undefined };
}
