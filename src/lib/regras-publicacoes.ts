import type { Formato, Rede } from "@/generated/prisma/enums";
import { deCampoLocal } from "@/lib/datas";
import { CATEGORIAS, KPIS } from "@/lib/estrategia";
import { REDES, type Entrada } from "@/lib/regras-clientes";
import { FORMATOS_POR_REDE } from "@/lib/redes";

type Ok<T> = { ok: true; dados: T };
type Falha = { ok: false; erro: string };

const texto = (v: Entrada[string]) => (Array.isArray(v) ? (v[0] ?? "") : (v ?? "")).trim();
const opcional = (v: Entrada[string]) => texto(v) || null;
const lista = (v: Entrada[string]) => (Array.isArray(v) ? v : v ? [v] : []);
const marcado = (v: Entrada[string]) => ["on", "1", "true", "sim"].includes(texto(v));

function urlOpcional(v: Entrada[string], campo: string): { ok: true; valor: string | null } | Falha {
  let u = opcional(v);
  if (!u) return { ok: true, valor: null };
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  try {
    const url = new URL(u);
    if (!url.hostname.includes(".")) throw new Error();
  } catch {
    return { ok: false, erro: `${campo} não parece um endereço válido.` };
  }
  if (u.length > 500) return { ok: false, erro: `${campo} pode ter no máximo 500 caracteres.` };
  return { ok: true, valor: u };
}

export type DadosPauta = {
  titulo: string;
  briefing: string | null;
  categoria: string | null;
  kpi: string | null;
  objetivo: string | null;
  gaveta: boolean;
  dataBase: Date | null;
  responsavelId: string | null;
};

export function validarPauta(e: Entrada): Ok<DadosPauta> | Falha {
  const titulo = texto(e.titulo);
  if (!titulo) return { ok: false, erro: "Informe o título da pauta." };
  if (titulo.length > 150) return { ok: false, erro: "O título pode ter no máximo 150 caracteres." };
  const briefing = opcional(e.briefing);
  if ((briefing?.length ?? 0) > 5000) return { ok: false, erro: "O briefing pode ter no máximo 5.000 caracteres." };
  const categoria = opcional(e.categoria);
  if (categoria && !CATEGORIAS.includes(categoria)) return { ok: false, erro: "Escolha uma categoria da lista." };
  const kpi = opcional(e.kpi);
  if (kpi && !KPIS.includes(kpi)) return { ok: false, erro: "Escolha um KPI da lista." };
  const objetivo = opcional(e.objetivo);
  if ((objetivo?.length ?? 0) > 300) return { ok: false, erro: "O objetivo pode ter no máximo 300 caracteres." };

  const gaveta = marcado(e.gaveta);
  let dataBase: Date | null = null;
  if (!gaveta) {
    const bruto = texto(e.dataBase);
    if (!bruto) return { ok: false, erro: "Informe a data e a hora de publicação, ou marque como conteúdo de gaveta." };
    dataBase = deCampoLocal(bruto);
    if (!dataBase) return { ok: false, erro: "A data e a hora de publicação estão inválidas." };
  }
  return {
    ok: true,
    dados: { titulo, briefing, categoria, kpi, objetivo, gaveta, dataBase, responsavelId: opcional(e.responsavelId) },
  };
}

export function validarRedes(e: Entrada): Ok<Rede[]> | Falha {
  const marcadas = lista(e.redes);
  const redes = REDES.filter((r) => marcadas.includes(r));
  if (redes.length === 0) return { ok: false, erro: "Escolha pelo menos uma rede." };
  return { ok: true, dados: redes };
}

export type DadosVariante = {
  formato: Formato;
  titulo: string | null;
  legenda: string | null;
  dataPublicacao: Date | null;
  cta: string | null;
  link: string | null;
  subtitulo: string | null;
  enqueteOpcoes: string[];
  enqueteDias: number | null;
  impulsionar: boolean;
  impulsoValor: string | null;
  impulsoDias: number | null;
  linkDrive: string | null;
};

const DURACOES_ENQUETE = [1, 3, 7, 14];

export function validarVariante(rede: Rede, e: Entrada): Ok<DadosVariante> | Falha {
  const formato = texto(e.formato) as Formato;
  if (!FORMATOS_POR_REDE[rede].includes(formato)) return { ok: false, erro: "Escolha um formato desta rede." };

  const titulo = opcional(e.titulo);
  const maxTitulo = formato === "enquete" ? 140 : 150;
  if ((titulo?.length ?? 0) > maxTitulo) return { ok: false, erro: `O título pode ter no máximo ${maxTitulo} caracteres.` };
  if (formato === "enquete" && !titulo) return { ok: false, erro: "Escreva a pergunta da enquete." };

  // Legenda: marcar "usar a legenda do Modelo" grava null (herda)
  const legenda = marcado(e.usarModelo) ? null : texto(e.legenda);
  let dataPublicacao: Date | null = null;
  if (!marcado(e.usarDataBase)) {
    const bruto = texto(e.dataPublicacao);
    if (bruto) {
      dataPublicacao = deCampoLocal(bruto);
      if (!dataPublicacao) return { ok: false, erro: "A data desta rede está inválida." };
    }
  }

  const cta = opcional(e.cta);
  if ((cta?.length ?? 0) > 60) return { ok: false, erro: "O CTA pode ter no máximo 60 caracteres." };
  const link = urlOpcional(e.link, "O link");
  if (!link.ok) return link;
  const linkDrive = urlOpcional(e.linkDrive, "O link da peça no Drive");
  if (!linkDrive.ok) return linkDrive;
  const subtitulo = opcional(e.subtitulo);
  if ((subtitulo?.length ?? 0) > 3000) return { ok: false, erro: "O texto extra pode ter no máximo 3.000 caracteres." };

  let enqueteOpcoes: string[] = [];
  let enqueteDias: number | null = null;
  if (formato === "enquete") {
    enqueteOpcoes = texto(e.enqueteOpcoes)
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean);
    if (enqueteOpcoes.length < 2 || enqueteOpcoes.length > 4)
      return { ok: false, erro: "A enquete precisa de 2 a 4 opções, uma por linha." };
    if (enqueteOpcoes.some((o) => o.length > 30)) return { ok: false, erro: "Cada opção da enquete pode ter até 30 caracteres." };
    enqueteDias = Number(texto(e.enqueteDias) || 7);
    if (!DURACOES_ENQUETE.includes(enqueteDias)) return { ok: false, erro: "Escolha a duração da enquete." };
  }

  const impulsionar = marcado(e.impulsionar);
  let impulsoValor: string | null = null;
  let impulsoDias: number | null = null;
  if (impulsionar) {
    const v = texto(e.impulsoValor).replace(/\./g, "").replace(",", ".");
    if (v) {
      if (!/^\d+(\.\d{1,2})?$/.test(v) || Number(v) > 99_999_999) return { ok: false, erro: "O valor do impulsionamento está inválido." };
      impulsoValor = v;
    }
    const d = texto(e.impulsoDias);
    if (d) {
      impulsoDias = Number(d);
      if (!Number.isInteger(impulsoDias) || impulsoDias < 1 || impulsoDias > 365)
        return { ok: false, erro: "O período do impulsionamento precisa ser de 1 a 365 dias." };
    }
  }

  return {
    ok: true,
    dados: {
      formato,
      titulo,
      legenda,
      dataPublicacao,
      cta,
      link: link.valor,
      subtitulo,
      enqueteOpcoes,
      enqueteDias,
      impulsionar,
      impulsoValor,
      impulsoDias,
      linkDrive: linkDrive.valor,
    },
  };
}

/** Nome de pasta seguro para o Drive. */
export function nomeDePasta(texto: string): string {
  return texto.replace(/[/\\]/g, "-").replace(/\s+/g, " ").trim().slice(0, 120) || "Sem título";
}
