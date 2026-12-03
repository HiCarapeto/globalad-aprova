import type { Rede } from "@/generated/prisma/enums";

/** Redes atendidas, na ordem do protótipo. */
export const REDES: Rede[] = ["instagram", "facebook", "linkedin", "x", "tiktok", "youtube"];

export const ROTULO_REDE: Record<Rede, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  linkedin: "LinkedIn",
  x: "X (Twitter)",
  tiktok: "TikTok",
  youtube: "YouTube",
};

export type DadosCliente = {
  nome: string;
  arroba: string | null;
  segmento: string | null;
  cor: string | null;
  site: string | null;
  cidade: string | null;
  redes: Rede[];
  aprovadorId: string | null;
  responsavelId: string | null;
};

export type Entrada = Record<string, string | string[] | undefined>;

const texto = (v: Entrada[string]) => (Array.isArray(v) ? v[0] : v ?? "").trim();
const opcional = (v: Entrada[string]) => texto(v) || null;

/** Valida e normaliza o formulário do cliente. Devolve os dados ou a mensagem de erro. */
export function validarCliente(e: Entrada): { ok: true; dados: DadosCliente } | { ok: false; erro: string } {
  const nome = texto(e.nome);
  if (!nome) return { ok: false, erro: "Informe o nome do cliente." };
  if (nome.length > 120) return { ok: false, erro: "O nome pode ter no máximo 120 caracteres." };

  let arroba = opcional(e.arroba);
  if (arroba) {
    arroba = arroba.replace(/^@+/, "");
    if (!/^[A-Za-z0-9._]{1,60}$/.test(arroba))
      return { ok: false, erro: "O @ pode ter só letras, números, ponto e sublinhado." };
  }

  let cor = opcional(e.cor);
  if (cor) {
    cor = cor.startsWith("#") ? cor : `#${cor}`;
    if (!/^#[0-9a-fA-F]{6}$/.test(cor)) return { ok: false, erro: "A cor precisa estar no formato #RRGGBB." };
    cor = cor.toLowerCase();
  }

  let site = opcional(e.site);
  if (site) {
    if (!/^https?:\/\//i.test(site)) site = `https://${site}`;
    try {
      const url = new URL(site);
      if (!url.hostname.includes(".")) throw new Error();
      site = url.toString().replace(/\/$/, "");
    } catch {
      return { ok: false, erro: "O site não parece um endereço válido." };
    }
    if (site.length > 200) return { ok: false, erro: "O site pode ter no máximo 200 caracteres." };
  }

  const segmento = opcional(e.segmento);
  const cidade = opcional(e.cidade);
  if ((segmento?.length ?? 0) > 80 || (cidade?.length ?? 0) > 80)
    return { ok: false, erro: "Segmento e cidade podem ter no máximo 80 caracteres." };

  const brutas = Array.isArray(e.redes) ? e.redes : e.redes ? [e.redes] : [];
  const redes = REDES.filter((r) => brutas.includes(r));

  return {
    ok: true,
    dados: {
      nome,
      arroba,
      segmento,
      cor,
      site,
      cidade,
      redes,
      aprovadorId: opcional(e.aprovadorId),
      responsavelId: opcional(e.responsavelId),
    },
  };
}

/** Iniciais para o avatar do cliente enquanto não há logo. */
export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  const letras = partes.length > 1 ? partes[0][0] + partes[partes.length - 1][0] : (partes[0] ?? "?").slice(0, 2);
  return letras.toUpperCase();
}
