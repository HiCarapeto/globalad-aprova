import type { Cliente, Rede, Versao } from "@/generated/prisma/client";
import type { DadosSim, MidiaSim } from "@/componentes/simulacoes/html";

type MidiaRetrato = { id: string; tipo: "imagem" | "video"; nome: string };

/** Dados da simulação a partir de uma versão enviada (o que o cliente aprova). */
export function simDaVersao(rede: Rede, v: Versao, cliente: Cliente): DadosSim {
  const capa = v.capa as MidiaRetrato | null;
  const midias = (v.midias as MidiaRetrato[]).map(
    (m): MidiaSim =>
      m.tipo === "video"
        ? { tipo: "video", src: `/api/midias/${m.id}`, poster: `/api/midias/${capa?.id ?? m.id}?miniatura=1` }
        : { tipo: "imagem", src: `/api/midias/${m.id}?miniatura=1` },
  );
  return {
    rede,
    formato: v.formato,
    titulo: v.titulo ?? "",
    legenda: v.legenda,
    subtitulo: v.subtitulo ?? "",
    enqueteOpcoes: v.enqueteOpcoes,
    enqueteDias: v.enqueteDias,
    cta: v.cta ?? "",
    link: v.link ?? "",
    impulsionar: v.impulsionar,
    data: v.dataPublicacao?.toISOString() ?? null,
    midias,
    cliente: {
      nome: cliente.nome,
      arroba: cliente.arroba,
      cor: cliente.cor,
      logoUrl: cliente.logoDriveId ? `/api/clientes/${cliente.id}/logo?v=${encodeURIComponent(cliente.logoDriveId)}` : null,
      site: cliente.site,
      cidade: cliente.cidade,
    },
  };
}
