import type { Formato, Rede } from "@/generated/prisma/enums";

/**
 * Regras por rede, portadas do protótipo (docs/referencia/aprova-artefato.html):
 * formatos, rótulos que mudam com a rede/formato, limites de texto.
 */

export const FORMATOS_POR_REDE: Record<Rede, Formato[]> = {
  instagram: ["estatico", "carrossel", "reels", "story"],
  facebook: ["estatico", "carrossel", "video", "reels", "story", "texto"],
  linkedin: ["texto", "estatico", "multiimagem", "carrossel", "video", "videovertical", "enquete", "artigo", "evento"],
  x: ["estatico", "carrossel", "video", "texto"],
  tiktok: ["video", "carrossel"],
  youtube: ["video", "shorts"],
};

const ROTULO_FORMATO: Record<Formato, string> = {
  estatico: "Imagem estática",
  carrossel: "Carrossel",
  video: "Vídeo",
  reels: "Reels",
  story: "Story",
  shorts: "Shorts",
  texto: "Só texto",
  artigo: "Artigo",
  multiimagem: "Várias imagens",
  videovertical: "Vídeo vertical",
  enquete: "Enquete",
  evento: "Evento",
};

const ROTULO_FORMATO_REDE: Partial<Record<Rede, Partial<Record<Formato, string>>>> = {
  linkedin: { estatico: "Imagem única", carrossel: "Documento (carrossel PDF)", texto: "Só texto" },
};

export function rotuloFormato(rede: Rede, formato: Formato): string {
  return ROTULO_FORMATO_REDE[rede]?.[formato] ?? ROTULO_FORMATO[formato];
}

/** Limite de caracteres do texto principal em cada rede. */
export const LIMITE_TEXTO: Record<Rede, number> = {
  x: 280,
  instagram: 2200,
  tiktok: 4000,
  linkedin: 3000,
  facebook: 63206,
  youtube: 5000,
};

/** Limite de hashtags, onde a rede impõe um. */
export const LIMITE_HASHTAGS: Partial<Record<Rede, number>> = { instagram: 30 };

/** Formatos com várias mídias, na ordem. */
export const FORMATOS_MULTIPLOS: Formato[] = ["carrossel", "story", "multiimagem"];

/** Formatos de vídeo (podem ter capa). */
export const FORMATOS_VIDEO: Formato[] = ["video", "reels", "shorts", "videovertical"];

/** Formatos sem mídia. */
export const FORMATOS_SEM_MIDIA: Formato[] = ["texto", "enquete"];

export function rotuloTitulo(rede: Rede, formato: Formato): string {
  if (rede === "linkedin") {
    const r: Partial<Record<Formato, string>> = {
      artigo: "Título do artigo",
      carrossel: "Título do documento (aparece no topo do carrossel)",
      enquete: "Pergunta da enquete (até 140 caracteres)",
      evento: "Nome do evento",
    };
    if (r[formato]) return r[formato]!;
  }
  if (rede === "youtube") return "Título do vídeo";
  return "Título na rede (opcional)";
}

/** Rótulo do campo extra, ou null se a combinação não usa. */
export function rotuloSubtitulo(rede: Rede, formato: Formato): string | null {
  if (rede !== "linkedin") return null;
  if (formato === "artigo") return "Texto do post que acompanha o artigo";
  if (formato === "evento") return "Data, horário e formato do evento (ex.: 10/12 às 19h · Online)";
  return null;
}

export function rotuloLegenda(rede: Rede, formato: Formato): string {
  if (rede === "linkedin" && formato === "artigo") return "Texto do artigo";
  if (rede === "youtube" && formato === "video") return "Descrição do vídeo";
  return rede === "linkedin" ? "Texto do post" : "Legenda";
}

export function rotuloMidia(rede: Rede, formato: Formato): string {
  if (FORMATOS_SEM_MIDIA.includes(formato)) return "Este formato não usa mídia";
  if (formato === "multiimagem") return "Imagens (até 20, na ordem)";
  if (formato === "evento") return "Capa do evento (proporção 4:1)";
  if (formato === "carrossel")
    return rede === "linkedin"
      ? "Páginas do documento, uma imagem por página"
      : "Imagens e vídeos do carrossel (na ordem)";
  if (formato === "story") return "Telas do story (na ordem)";
  if (FORMATOS_VIDEO.includes(formato)) return "Vídeo";
  return "Imagem";
}

/** Caracteres como a rede conta (emoji conta como um). */
export function contarCaracteres(texto: string): number {
  return [...texto].length;
}

export function contarHashtags(texto: string): number {
  return (texto.match(/(^|[^\p{L}\p{N}_&])#[\p{L}\p{N}_]+/gu) ?? []).length;
}

/** Problemas de texto para a rede (vazio = ok). */
export function avisosDeTexto(rede: Rede, texto: string): string[] {
  const avisos: string[] = [];
  const n = contarCaracteres(texto);
  if (n > LIMITE_TEXTO[rede])
    avisos.push(`Passa do limite de ${LIMITE_TEXTO[rede].toLocaleString("pt-BR")} caracteres em ${n - LIMITE_TEXTO[rede]}.`);
  const limite = LIMITE_HASHTAGS[rede];
  const h = contarHashtags(texto);
  if (limite && h > limite) avisos.push(`Tem ${h} hashtags; o limite é ${limite}.`);
  return avisos;
}
