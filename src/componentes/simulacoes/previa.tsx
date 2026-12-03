"use client";

import "./simulacoes.css";
import { createContext, useContext, useMemo, useState } from "react";
import type { Formato, Rede } from "@/generated/prisma/enums";
import { simular, type DadosSim } from "./html";

/** Dados salvos de uma rede, com o que é preciso para aplicar a herança do Modelo ao vivo. */
export type PreviaRede = {
  dados: DadosSim;
  herdaLegenda: boolean;
  herdaData: boolean;
  /** Data-base da pauta (ISO) — usada quando a rede herda a data */
  dataBase: string | null;
};

/** O que os formulários mandam enquanto a pessoa digita (ainda não salvo). */
export type AlteracaoRede = Partial<Omit<DadosSim, "rede" | "midias" | "cliente">> & {
  herdaLegenda?: boolean;
  herdaData?: boolean;
};

type Contexto = {
  legendaModelo?: string;
  alteracoes: Partial<Record<Rede, AlteracaoRede>>;
  mudarModelo: (legenda: string) => void;
  mudarRede: (rede: Rede, alteracao: AlteracaoRede) => void;
};

const PreviaContexto = createContext<Contexto | null>(null);

/** Envolve o editor para os formulários atualizarem a prévia ao vivo. */
export function ProvedorPrevia({ children }: { children: React.ReactNode }) {
  const [legendaModelo, setLegendaModelo] = useState<string>();
  const [alteracoes, setAlteracoes] = useState<Contexto["alteracoes"]>({});
  const valor = useMemo<Contexto>(
    () => ({
      legendaModelo,
      alteracoes,
      mudarModelo: setLegendaModelo,
      mudarRede: (rede, alteracao) => setAlteracoes((a) => ({ ...a, [rede]: alteracao })),
    }),
    [legendaModelo, alteracoes],
  );
  return <PreviaContexto.Provider value={valor}>{children}</PreviaContexto.Provider>;
}

/** Para os formulários: funções que atualizam a prévia (não fazem nada fora do provedor). */
export function usePrevia() {
  const c = useContext(PreviaContexto);
  return {
    mudarModelo: c?.mudarModelo ?? (() => {}),
    mudarRede: c?.mudarRede ?? (() => {}),
  };
}

/** Lê os campos do formulário da rede como alteração da prévia. */
export function alteracaoDoFormulario(form: HTMLFormElement): AlteracaoRede {
  const f = new FormData(form);
  const t = (k: string) => String(f.get(k) ?? "");
  const herdaData = f.get("usarDataBase") === "on";
  const dataLocal = t("dataPublicacao");
  return {
    formato: t("formato") as Formato,
    titulo: t("titulo"),
    legenda: t("legenda"),
    herdaLegenda: f.get("usarModelo") === "on",
    subtitulo: t("subtitulo"),
    enqueteOpcoes: t("enqueteOpcoes")
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean),
    enqueteDias: Number(t("enqueteDias")) || null,
    cta: t("cta"),
    link: t("link"),
    impulsionar: f.get("impulsionar") === "on",
    herdaData,
    data: !herdaData && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(dataLocal) ? `${dataLocal}:00-03:00` : undefined,
  };
}

/** Uma simulação, com carrossel e vídeo de toque funcionando. */
export function Simulacao({ dados }: { dados: DadosSim }) {
  const [indice, setIndice] = useState(0);
  const total = Math.max(1, dados.midias.length);
  const i = Math.min(indice, total - 1);
  const html = useMemo(() => simular(dados, i), [dados, i]);
  return (
    <div
      className="stage"
      onClick={(e) => {
        const alvo = e.target as HTMLElement;
        const seta = alvo.closest<HTMLElement>("[data-car]");
        if (seta) {
          setIndice(Math.max(0, Math.min(total - 1, i + Number(seta.dataset.car))));
          return;
        }
        const video = alvo.closest<HTMLVideoElement>("video.tapv");
        if (video) {
          const dica = video.nextElementSibling;
          if (video.paused) {
            video.play().catch(() => {});
            dica?.setAttribute("hidden", "");
          } else {
            video.pause();
            dica?.removeAttribute("hidden");
          }
        }
      }}
      // O HTML vem de simular(), que escapa todo texto digitado
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/** Coluna de prévia do editor: uma simulação por rede, atualizada ao vivo. */
export function PainelPrevia({
  redes,
  redeInicial,
  rotulos,
  legendaModelo,
}: {
  redes: PreviaRede[];
  redeInicial: Rede;
  rotulos: Record<Rede, string>;
  /** Legenda-modelo salva (a que está sendo digitada vem do provedor) */
  legendaModelo: string;
}) {
  const c = useContext(PreviaContexto);
  const [rede, setRede] = useState<Rede>(redeInicial);
  const atual = redes.find((r) => r.dados.rede === rede) ?? redes[0];
  if (!atual) return null;

  // Aplica o que está sendo digitado (ainda não salvo) sobre o que está salvo
  const alt = c?.alteracoes[atual.dados.rede] ?? {};
  const herdaLegenda = alt.herdaLegenda ?? atual.herdaLegenda;
  const herdaData = alt.herdaData ?? atual.herdaData;
  const dados: DadosSim = {
    ...atual.dados,
    formato: alt.formato ?? atual.dados.formato,
    titulo: alt.titulo ?? atual.dados.titulo,
    subtitulo: alt.subtitulo ?? atual.dados.subtitulo,
    enqueteOpcoes: alt.enqueteOpcoes ?? atual.dados.enqueteOpcoes,
    enqueteDias: alt.enqueteDias ?? atual.dados.enqueteDias,
    cta: alt.cta ?? atual.dados.cta,
    link: alt.link ?? atual.dados.link,
    impulsionar: alt.impulsionar ?? atual.dados.impulsionar,
    legenda: herdaLegenda ? (c?.legendaModelo ?? legendaModelo) : (alt.legenda ?? atual.dados.legenda),
    data: herdaData ? atual.dataBase : (alt.data ?? atual.dados.data),
  };

  return (
    <div className="painel-previa">
      {redes.length > 1 && (
        <div className="seletor-rede" role="group" aria-label="Rede da prévia">
          {redes.map((r) => (
            <button
              key={r.dados.rede}
              type="button"
              aria-pressed={r.dados.rede === atual.dados.rede}
              onClick={() => setRede(r.dados.rede)}
            >
              {rotulos[r.dados.rede]}
            </button>
          ))}
        </div>
      )}
      <Simulacao key={`${atual.dados.rede}-${dados.formato}-${dados.midias.length}`} dados={dados} />
    </div>
  );
}
