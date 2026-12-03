"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { acaoNaRede } from "@/app/(app)/aprovacao-acoes";
import type { StatusVariante } from "@/generated/prisma/enums";
import { ROTULO_STATUS_VARIANTE } from "@/lib/fluxo";
import { rotuloFormato } from "@/lib/redes";
import { Miniatura } from "./card";
import { IconeRede } from "./icone-rede";
import type { Alvo, PecaVista } from "./tipos";

const ORDEM: StatusVariante[] = [
  "em_producao",
  "em_aprovacao",
  "ajuste_solicitado",
  "standby",
  "aprovada",
  "publicada",
  "gaveta",
  "reprovada",
  "cancelada",
];
const PADRAO: StatusVariante[] = ["em_producao", "em_aprovacao", "ajuste_solicitado", "standby", "aprovada", "publicada"];
const CHAVE = (lado: string) => `aprova.kanban.colunas.${lado}`;

/**
 * Kanban por status. A equipe arrasta para as mudanças permitidas pelas regras
 * (decisão 2 da etapa 7); quando a mudança precisa de mais dados, abre a peça.
 * O cliente não arrasta.
 */
export function Kanban({
  pecas,
  alvos,
  lado,
  mostrarCliente,
}: {
  pecas: PecaVista[];
  /** Por peça: status de destino → ação */
  alvos: Record<string, Partial<Record<StatusVariante, Alvo>>>;
  lado: "equipe" | "cliente";
  mostrarCliente?: boolean;
}) {
  const router = useRouter();
  const [visiveis, setVisiveis] = useState<StatusVariante[]>(PADRAO);
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [sobre, setSobre] = useState<StatusVariante | null>(null);
  const [aviso, setAviso] = useState<{ erro?: string; sucesso?: string }>({});
  const [pendente, iniciar] = useTransition();

  useEffect(() => {
    try {
      const salvas = JSON.parse(localStorage.getItem(CHAVE(lado)) ?? "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- lê a preferência salva só no navegador
      if (Array.isArray(salvas)) setVisiveis(ORDEM.filter((s) => salvas.includes(s)));
    } catch {
      // sem localStorage: fica o padrão
    }
  }, [lado]);

  const alternar = (s: StatusVariante) => {
    const novas = visiveis.includes(s) ? visiveis.filter((x) => x !== s) : ORDEM.filter((x) => x === s || visiveis.includes(x));
    setVisiveis(novas);
    try {
      localStorage.setItem(CHAVE(lado), JSON.stringify(novas));
    } catch {
      // ignora
    }
  };

  const peca = pecas.find((p) => p.id === arrastando);
  const alvosDoArrasto = arrastando ? (alvos[arrastando] ?? {}) : {};

  function soltar(destino: StatusVariante) {
    setSobre(null);
    if (!peca || peca.status === destino) return;
    const alvo = alvosDoArrasto[destino];
    setArrastando(null);
    if (!alvo) {
      setAviso({ erro: `Não dá para mover “${peca.titulo}” para ${ROTULO_STATUS_VARIANTE[destino]}. Abra a peça para ver as opções.` });
      return;
    }
    if (alvo.abrir) {
      router.push(peca.href);
      return;
    }
    if (alvo.confirmar && !window.confirm(alvo.confirmar)) return;
    const f = new FormData();
    f.set("publicacaoId", peca.publicacaoId);
    f.set("varianteId", peca.id);
    f.set("acao", alvo.acao);
    iniciar(async () => {
      const r = await acaoNaRede({}, f);
      setAviso(r.erro ? { erro: r.erro } : { sucesso: `“${peca.titulo}” foi para ${ROTULO_STATUS_VARIANTE[destino]}.` });
      router.refresh();
    });
  }

  return (
    <>
      <div className="kbcols" role="group" aria-label="Colunas do kanban">
        <span className="lbl">Colunas</span>
        {ORDEM.map((s) => (
          <button key={s} type="button" className="kbc" aria-pressed={visiveis.includes(s)} onClick={() => alternar(s)}>
            <span className="ck">{visiveis.includes(s) ? "✓" : "+"}</span>
            {ROTULO_STATUS_VARIANTE[s]} <b>{pecas.filter((p) => p.status === s).length}</b>
          </button>
        ))}
      </div>
      {lado === "equipe" && <p className="kb-hint">Arraste um card para mudar o status. Só aparecem destacadas as colunas permitidas.</p>}
      {(aviso.erro || aviso.sucesso) && (
        <p className={`msg ${aviso.erro ? "msg-erro" : "msg-ok"}`} role="status" style={{ marginBottom: 12 }}>
          {aviso.erro ?? aviso.sucesso}
        </p>
      )}
      {visiveis.length === 0 ? (
        <p className="dica">Nenhuma coluna visível. Escolha as colunas acima.</p>
      ) : (
        <div className={`kanban${pendente ? " ocupado" : ""}`}>
          {visiveis.map((s) => {
            const l = pecas.filter((p) => p.status === s);
            const permitido = arrastando ? s === peca?.status || Boolean(alvosDoArrasto[s]) : true;
            return (
              <section
                key={s}
                className={`kb-col${arrastando ? (permitido && s !== peca?.status ? " drop-ok" : s !== peca?.status ? " drop-no" : "") : ""}${sobre === s ? " drop-over" : ""}`}
                aria-label={ROTULO_STATUS_VARIANTE[s]}
                onDragOver={(e) => {
                  if (!arrastando) return;
                  e.preventDefault();
                  setSobre(s);
                }}
                onDragLeave={() => setSobre((x) => (x === s ? null : x))}
                onDrop={(e) => {
                  e.preventDefault();
                  soltar(s);
                }}
              >
                <div className="kb-h">
                  <i style={{ background: `var(--${s === "em_aprovacao" ? "wait" : s === "ajuste_solicitado" ? "adj" : s === "em_producao" ? "prod" : s === "standby" ? "sb" : s === "aprovada" ? "ok" : s === "publicada" ? "pub" : s === "gaveta" ? "gav" : s === "reprovada" ? "rej" : "can"})` }} />
                  {ROTULO_STATUS_VARIANTE[s]}
                  <b>{l.length}</b>
                </div>
                <div className="kb-b">
                  {l.length === 0 && <span className="kb-empty">Vazio</span>}
                  {l.map((p) => {
                    const arrastavel = lado === "equipe" && Object.keys(alvos[p.id] ?? {}).length > 0;
                    return (
                      <Link
                        key={p.id}
                        href={p.href}
                        className={`kb-card${arrastando === p.id ? " dragging" : ""}`}
                        draggable={arrastavel}
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = "move";
                          // A mensagem anterior fica: tirá-la agora mexeria no layout no meio do arrasto
                          setArrastando(p.id);
                        }}
                        onDragEnd={() => {
                          setArrastando(null);
                          setSobre(null);
                        }}
                      >
                        <span className="kb-top">
                          <Miniatura p={p} tamanho={40} />
                          <b>{p.titulo}</b>
                        </span>
                        <small>
                          <IconeRede rede={p.rede} tamanho={13} />
                          {rotuloFormato(p.rede, p.formato)} · <span className="mono">{p.data ? p.dataTexto : "Sem data"}</span>
                          {p.versao ? ` · v${p.versao}` : ""}
                          {mostrarCliente ? ` · ${p.cliente.nome}` : ""}
                        </small>
                        {p.pedidoUso && <span className="gav-req">Pedido para usar</span>}
                        {p.statusPauta !== "aprovada" && p.status === "em_producao" && <span className="kb-note">Pauta ainda não aprovada</span>}
                        {p.nota && <span className="kb-note">“{p.nota}”</span>}
                      </Link>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
